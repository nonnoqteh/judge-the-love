//go:build linux

package main

// Linux-only harness for the Windows launcher. An ephemeral key never reaches disk.
import (
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"golang.org/x/crypto/ssh"
	"net"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func protect([]byte) ([]byte, error)   { return []byte("test-marker"), nil }
func unprotect([]byte) ([]byte, error) { return nil, errors.New("Windows only") }
func openBrowser(string) error         { return errors.New("Windows only") }
func showError(string)                 {}
func TestAccess(t *testing.T) {
	p := &panel{token: "test", host: "127.0.0.1:1234", done: make(chan struct{}, 1)}
	for _, test := range []struct {
		host, token, origin, method string
		want                        int
	}{
		{"localhost:1234", "test", "", "GET", 403},
		{p.host, "", "", "GET", 401},
		{p.host, "test", "https://example.com", "POST", 403},
		{p.host, "test", "http://" + p.host, "POST", 200},
	} {
		r := httptest.NewRequest(test.method, "http://"+test.host+"/panel/close", nil)
		r.Header.Set("Authorization", "Bearer "+test.token)
		r.Header.Set("Origin", test.origin)
		w := httptest.NewRecorder()
		p.ServeHTTP(w, r)
		if w.Code != test.want {
			t.Fatal(w.Code)
		}
	}
}
func TestChannel(t *testing.T) {
	_, priv, _ := ed25519.GenerateKey(rand.Reader)
	_, host, _ := ed25519.GenerateKey(rand.Reader)
	key, _ := ssh.NewSignerFromKey(host)
	deviceKey, _ := ssh.NewSignerFromKey(priv)
	cfg := &ssh.ServerConfig{PublicKeyCallback: func(_ ssh.ConnMetadata, k ssh.PublicKey) (*ssh.Permissions, error) {
		if ssh.FingerprintSHA256(k) == ssh.FingerprintSHA256(deviceKey.PublicKey()) {
			return nil, nil
		}
		return nil, errors.New("unexpected device")
	}}
	cfg.AddHostKey(key)
	listener, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	go func() {
		for {
			c, e := listener.Accept()
			if e != nil {
				return
			}
			go func() {
				defer c.Close()
				_, channels, reqs, e := ssh.NewServerConn(c, cfg)
				if e != nil {
					return
				}
				go ssh.DiscardRequests(reqs)
				for ch := range channels {
					s, q, e := ch.Accept()
					if e != nil {
						return
					}
					r := <-q
					if r.Type != "exec" {
						return
					}
					r.Reply(true, nil)
					cmd := exec.Command("python3", "-I", os.Getenv("TEST_BRIDGE"))
					cmd.Stdin = s
					cmd.Stdout = s
					if os.Getenv("TEST_BRIDGE") == "" {
						s.Write([]byte(`{"status":200,"body":{"pending":1}}`))
					} else if cmd.Run() != nil {
						return
					}
					s.SendRequest("exit-status", false, ssh.Marshal(struct{ Status uint32 }{0}))
					s.Close()
				}
			}()
		}
	}()
	d := device{Seed: priv.Seed(), Address: listener.Addr().String(), Fingerprint: ssh.FingerprintSHA256(key.PublicKey())}
	wrong := d
	wrong.Fingerprint = "no"
	if _, err = remote(wrong, message{Method: "GET", Route: "overview"}); err == nil {
		t.Fatal("host mismatch accepted")
	}
	res, err := remote(d, message{Method: "GET", Route: "overview"})
	if err != nil || res.Status != 200 || !strings.Contains(string(res.Body), "pending") {
		t.Fatal(res.Status, err)
	}
	if os.Getenv("TEST_BRIDGE") != "" {
		p := &panel{device: device{Seed: d.Seed}, file: filepath.Join(t.TempDir(), "marker"), token: rand.Text(), done: make(chan struct{}, 1), send: remote}
		srv := httptest.NewUnstartedServer(p)
		p.host = srv.Listener.Addr().String()
		srv.Start()
		defer srv.Close()
		path := filepath.Join(t.TempDir(), "test.py")
		os.WriteFile(path, []byte(`from playwright.sync_api import sync_playwright,expect
import sys,os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page()
 p.on('pageerror',lambda e: print(e))
 p.goto(sys.argv[1])
 expect(p.locator('#gate textarea')).to_be_visible()
 assert 'pair-panel.sh' in p.locator('#gate textarea').input_value()
 p.locator('#gate label input').first.fill(sys.argv[2])
 p.locator('#gate label input').last.fill(sys.argv[3])
 p.locator('#gate .primary').click()
 expect(p.locator('#dashboard')).to_be_visible(timeout=9000)
 p=b.new_page()
 p.goto(sys.argv[1])
 expect(p.locator('#dashboard')).to_be_visible(timeout=9000)
 assert '#' not in p.url
 for btn in p.locator('nav button').all():
  btn.click()
  expect(p.locator('#reload')).to_be_enabled()
  assert 'ارتباط' not in p.locator('#status').inner_text()
 p.locator('[data-view="monitor"]').click()
 expect(p.locator('.timeline')).to_be_visible(timeout=9000)
 expect(p.locator('.checks')).to_contain_text('آماده')
 p.locator('.ranges button').last.click()
 expect(p.locator('.ranges button').last).to_have_attribute('aria-pressed','true')
 p.set_viewport_size({"width":1040,"height":920})
 if os.getenv("PANEL_PREVIEW"):
  p.screenshot(path=os.getenv("PANEL_PREVIEW"),full_page=True)
 p.set_viewport_size({"width":360,"height":790})
 assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
 p.locator('[data-view="traffic"]').click()
 expect(p.locator('.timeline')).to_have_count(0)
 p.locator('#leave').click()
 expect(p.locator('#gate')).to_contain_text('قفل شد')
`), 0600)
		cmd := exec.Command("python", path, srv.URL+"/#"+p.token, d.Address, d.Fingerprint)
		if out, e := cmd.CombinedOutput(); e != nil {
			t.Fatal(e, string(out))
		}
		select {
		case <-p.done:
		case <-time.After(time.Second):
			t.Fatal("lock failed")
		}
	}
}
