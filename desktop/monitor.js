"use strict";
function setupMonitor(fetchReport, renew) {
  sections.monitor = ["پایش سرور", "هر دقیقه تازه می‌شه. ساعت‌ها به وقت تهران هستن."];
  let week = false, pending = false;
  const number = n => n.toLocaleString("fa-IR", { maximumFractionDigits: 1 });
  const date = t => t ? new Date(t * 1000).toLocaleString("fa-IR", {
    timeZone:"Asia/Tehran", month:"short", day:"numeric", hour:"2-digit", minute:"2-digit"
  }) : "نامشخص";
  function box(cls, text="") {
    const node = element("div", text);
    node.className = cls;
    return node;
  }
  function svg(tag, attrs, parent) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k,v] of Object.entries(attrs)) node.setAttribute(k, v);
    parent.append(node);
    return node;
  }
  function cat(parent, warning) {
    const icon = svg("svg",{viewBox:"0 0 32 28",width:84,height:74,
      "shape-rendering":"crispEdges","aria-hidden":true},parent);
    const path = (d,fill) => svg("path",{d,fill},icon);
    const ink="#402534";
    path("M5 3h4v2h3v2h8V5h3V3h4v9h2v9h-3v3h-5v2H11v-2H6v-3H3v-9h2z",ink);
    path("M7 5h1v2h3v2h10V7h3V5h1v9h2v5h-3v3h-4v2h-8v-2H8v-3H5v-5h2z","#ffb65c");
    path("M10 19h3v-2h6v2h3v3h-2v2h-8v-2h-2z","#fff6da");
    path("M6 17h4v2H6zM22 17h4v2h-4zM15 16h2v2h-2z","#de5266");
    path("M1 15h5v1H1zM26 15h5v1h-5zM0 19h6v1H0zM26 19h6v1h-6z",ink);
    const eyes=path(warning?"M9 12h3v4H9zM20 12h3v4h-3zM14 20h4v-1h-4z":
      "M9 15v-3h4v3h-1v-1h-2v1zM19 15v-3h4v3h-1v-1h-2v1zM13 18h2v1h2v-1h2v2h-6z",ink);
    eyes.setAttribute("class","blink");
    path(warning?"M15 0h2v4h-2zM15 5h2v1h-2z":"M13 1h2v1h2V1h2v3h-2v2h-2V4h-2z","#c33350");
  }
  function plot(root, data) {
    const rows = week ? data.week : data.day;
    const step = week ? 3600 : 300;
    const from = data.generated - (week ? 168 : 24)*3600;
    const controls = box("bar");
    controls.append(element("b","میانگین مصرف"),element("small",week?"هر یک ساعت":"هر پنج دقیقه"));
    const group = box("ranges");
    for (const [value,name] of [[false,"۲۴ ساعت"],[true,"۷ روز"]]) {
      const btn = action(name,()=>{ renew(); week=value; plot(root,data); });
      btn.setAttribute("aria-pressed", String(week===value));
      group.append(btn);
    }
    controls.append(group);
    const legend = box("legend");
    legend.append(element("b","● پردازنده"),element("b","● حافظه"));
    root.replaceChildren(controls,legend);
    if (!rows?.length) { root.append(element("p","هنوز نمونه‌ای برای نمایش نداریم.")); return; }
    const graph = svg("svg",{viewBox:"0 0 760 194",class:"timeline",role:"img",
      "aria-label":"درصد مصرف پردازنده و رم در "+(week?"هفته":"شبانه‌روز")+" گذشته"},root);
    const x=t=>42+704*(t-from)/(data.generated-from);
    const y=n=>178-1.6*n;
    for(const n of [0,25,50,75,100]){
      svg("path",{d:"M42 "+y(n)+"h704",stroke:"#eadad1","stroke-dasharray":"5 5"},graph);
      svg("text",{x:2,y:y(n)+5,fill:"#795c58"},graph).textContent=number(n);
    }
    for (const [i,color] of [[1,"#b63056"],[2,"#08786c"]]) {
      let d="",last;
      for(const row of rows) {
        const point=x(row[0])+" "+y(row[i]);
        d+=(!last || row[0]-last>step*1.6?"M":"L")+point;
        if(!last || row[0]-last>step*1.6 || row===rows.at(-1))
          svg("circle",{cx:x(row[0]),cy:y(row[i]),r:3,fill:color},graph);
        last=row[0];
      }
      svg("path",{d,fill:"none",stroke:color,"stroke-width":2.5,"stroke-linejoin":"round"},graph);
    }
    const axis=box("axis");
    axis.append(element("span",date(from)),element("span",date(data.generated)));
    const detail=element("small","");
    function inspect(row){
      detail.textContent=date(row[0])+" · پردازنده "+number(row[1])+"٪ · رم "+number(row[2])+"٪";
    }
    inspect(rows.at(-1));
    graph.onpointermove=e=>{
      const rect=graph.getBoundingClientRect();
      const px=760*(e.clientX-rect.left)/rect.width;
      inspect(rows.reduce((a,b)=>Math.abs(x(a[0])-px)<Math.abs(x(b[0])-px)?a:b));
    };
    root.append(axis,detail);
  }
  function render(data) {
    const {now,latest,recent=[],version,main}=data;
    const stale = !latest || now-latest[0]>210 || now-data.generated>210;
    const alerts=[];
    if(stale) alerts.push("نمونهٔ تازه نداریم");
    if(!data.api) alerts.push("بک‌اند پاسخ نمی‌ده");
    else if(!data.ready) alerts.push("پایگاه داده آماده نیست");
    if(!data.backup || now-data.backup>26*3600) alerts.push("بکاپ تازه پیدا نشد");
    if(!stale) {
      if(recent.length===3 && recent.every(r=>r[0]>=90)) alerts.push("مصرف پردازنده بالاست");
      if(recent.length===3 && recent.every(r=>r[1]<128)) alerts.push("رم آزاد کمه");
      if(latest[5]>=85 || latest[6]<2 || latest[7]>=90) alerts.push("فضای دیسک رو بررسی کن");
    }
    const pane=box("host");
    const hero=box(alerts.length?"health warning":"health");
    cat(hero,alerts.length);
    const caption=box("");
    caption.append(element("h3",alerts.length?"پیشی کمک می‌خواد!":"پیشی سرحاله!"),
      element("div",alerts.join(" • ") || "سرویس‌ها آماده‌ان"),
      element("small","آخرین نمونه · "+date(latest?.[0])));
    hero.append(caption);
    pane.append(hero);
    if(latest) {
      const cards=box("resources");
      for(const [name,n,sub] of [["پردازنده",1,"درصد مصرف"],["حافظه",2,number(latest[3])+" مگابایت در دسترس"],
        ["دیسک",5,number(latest[6])+" گیگابایت آزاد"]]) {
        const tile=box("resource",name);
        const bar=element("progress","");
        bar.max=100; bar.value=latest[n]; bar.setAttribute("aria-label",name);
        tile.append(element("strong",number(latest[n])+"٪"),bar,element("small",sub));
        cards.append(tile);
      }
      const chart=box("chart");
      plot(chart,data);
      pane.append(cards,chart);
    }
    const details=box("checks");
    function item(label,value) {
      const tile=box("check",label);
      tile.append(element("b",value)); details.append(tile);
    }
    item("بک‌اند",data.api?"در دسترس":"قطع");
    item("پایگاه داده",!data.api?"نامشخص":data.ready?"آماده":"در دسترس نیست");
    item("آخرین بکاپ محلی",date(data.backup));
    item("آخرین انتشار موفق",date(data.deployed));
    item("نسخهٔ منتشرشده",version?.slice(0,12)||"نامشخص");
    item("آخرین نسخهٔ گیت‌هاب",main?.slice(0,12)||"نامشخص");
    const match=stale || !main || !version || !data.checked || now-data.checked>900
      ? "وضعیت همگام‌سازی نامشخصه" : version===main?"با گیت‌هاب همگامه":"نسخهٔ منتشرشده با main فرق داره";
    pane.append(details,element("p",match+" · آخرین بررسی "+date(data.checked)));
    byId("queue").replaceChildren(pane);
  }
  async function refresh() {
    if(pending || view!=="monitor" || !code) return;
    pending=true;
    const status=byId("status");
    try {
      const data=await fetchReport();
      if(view!=="monitor" || !code) return;
      render(data);
      status.textContent="";
      byId("dashboard").hidden=byId("leave").hidden=false;
      byId("gate").hidden=true;
    } catch {
      if(view==="monitor" && code) {
        byId("queue").replaceChildren();
        status.textContent="پایش در دسترس نیست. اتصال و نصب پایشگر پنل روی سرور رو بررسی کن.";
      }
    } finally { pending=false; }
  }
  function open() {
    renew();
    selectView("monitor");
    byId("status").textContent="در حال دریافت وضعیت سرور…";
    return refresh();
  }
  const button=action("پایش سرور",open);
  button.dataset.view="monitor";
  button.setAttribute("aria-pressed","false");
  document.querySelector('[data-view="traffic"]').after(button);
  byId("reload").onclick=()=>{ renew(); return view==="monitor"?refresh():load(); };
  setInterval(()=>{if(!document.hidden) refresh();},60000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden) refresh();});
  return open;
}
