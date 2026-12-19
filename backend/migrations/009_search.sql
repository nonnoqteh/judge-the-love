-- A separate index keeps votes and reaction counter updates off the search write path.
-- Pairs work with Persian text even on a cluster initialized with LC_CTYPE=C.
CREATE FUNCTION story_fold(value text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT lower(regexp_replace(
    translate(normalize(value, NFKC), 'يىك۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', 'ییک01234567890123456789'),
    U&'[[:space:]\200C\200D\0640\064B-\065F\FEFF]', '', 'g'))
$$;

CREATE FUNCTION story_pairs(value text) RETURNS text[]
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT ARRAY(
    SELECT DISTINCT pair FROM (
      SELECT letter || lead(letter) OVER (ORDER BY n) AS pair
      FROM string_to_table(value, NULL) WITH ORDINALITY AS chars(letter, n)
    ) AS pairs WHERE pair IS NOT NULL
  )
$$;

CREATE TABLE story_search (
  post_id uuid PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  folded text NOT NULL
);

CREATE FUNCTION story_fields(title text, body text, category text, tags text[]) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN story_fold(title) || chr(10) || story_fold(body) || chr(10) ||
       story_fold(category) || chr(10) ||
       coalesce((SELECT string_agg(story_fold(tag), chr(10)) FROM unnest(tags) AS tag), '');

-- Keep new posts from falling between the backfill and trigger installation.
LOCK TABLE posts IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO story_search(post_id, folded)
SELECT id, story_fields(title, body, category, tags)
FROM posts WHERE story_id IS NULL AND NOT hidden;

CREATE INDEX story_search_pairs ON story_search USING gin(story_pairs(folded)) WITH (fastupdate=off);

CREATE FUNCTION update_story_search() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.hidden OR NEW.story_id IS NOT NULL THEN
    DELETE FROM story_search WHERE post_id=NEW.id;
  ELSE
    INSERT INTO story_search(post_id, folded)
    VALUES (NEW.id, story_fields(NEW.title, NEW.body, NEW.category, NEW.tags))
    ON CONFLICT (post_id) DO UPDATE SET folded=excluded.folded;
  END IF;
  RETURN NULL;
END;
$$;

CREATE TRIGGER story_search_sync
AFTER INSERT OR UPDATE OF title, body, category, tags, hidden, story_id ON posts
FOR EACH ROW EXECUTE FUNCTION update_story_search();
