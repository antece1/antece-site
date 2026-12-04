# How to use your personal page

Your page: https://www.antece.com/taiweian/
Your blog: https://www.antece.com/taiweian/blog/

(This file starts with `_`, so it is never shown on the website.)

## Write a new blog post (works in the browser, no install)

1. Open https://github.com/antece1/antece-site/tree/main/taiweian/_posts
2. Click **Add file → Create new file**.
3. Name it `YEAR-MONTH-DAY-short-title.md`, for example `2026-12-05-my-first-pcb.md`.
   Use English letters, numbers and dashes in the file name. It becomes the web address:
   `www.antece.com/taiweian/blog/my-first-pcb/`
4. Paste this at the top, then write the post twice: English in the first block, Chinese in the second.
   Every post is in both languages, with English shown first. The EN / 中文 buttons at the top right
   of the post appear on their own when the post has a `title_zh` line.

   ```
   ---
   title: "My first PCB"
   title_zh: "我的第一块 PCB"
   description: "One line about the post. It is the preview on the blog list."
   description_zh: "一句话介绍这篇文章。"
   ---

   <div class="lang lang-en" lang="en" markdown="1">

   Your first paragraph.

   ## A heading

   More text. **Bold**, *italic*, [a link](https://example.com).

   - a list item
   - another item

   </div>

   <div class="lang lang-zh" lang="zh-CN" markdown="1">

   第一段。

   ## 小标题

   更多内容。

   </div>
   ```

   Keep the empty lines around the `<div>` lines, or the text inside is not formatted.
   Pictures can be used in both blocks with the same path.

5. Click **Commit changes**. The post is live in about 1 to 2 minutes.

A visitor's language choice is remembered for all posts. To link to the Chinese version, add
`?lang=zh` to the address, for example `www.antece.com/taiweian/blog/my-first-pcb/?lang=zh`.

Pictures: upload them into the `taiweian/img/` folder, then write
`![what the picture shows](/taiweian/img/photo.jpg)` in your post.

To hide a post again, delete its file, or add `published: false` under the title line.

## Change your name, bio or links

Edit `_data/taiweian.yml` (at the top of the repo): `name`, `full_name`, `bio`, and the
links shown at the top right of the homepage. Each link has only a `title` and a `url`.

## The login passwords and the visit records

Every page under `www.antece.com/taiweian/` (the flowchart and the blog) asks for a password first.
There are two: your own (owner) and the one you give to others (guest). A password is remembered
until the browser tab is closed. A browser that logs in with your own password is marked as yours:
nothing it does is recorded from then on, and the rows it left before (the login page) are deleted
from the sheet. So give others only the guest password, and do not type your own on someone else's
phone or computer: that browser would stop being recorded too (until its site data is cleared).

To change the passwords: open `taiweian/_locktool.html` on your computer, type both under
**Login passwords**, press **Make**, and paste the four lines over the `login:` lines in
`_data/taiweian.yml`. To take the login away, delete those lines.

Visits by everyone else are recorded in the Google Sheet "taiweian 访问记录 · Visits" in your Google
Drive: when someone sees the login page, types a wrong password, logs in, opens a page, or opens a
node. Each row has the time, a random number for the browser (the same browser keeps the same number),
the page, where they came from, language, time zone, screen size and browser. Names and the
passwords people type are not recorded. The login page tells visitors in one line that visits are
recorded, with a link to the privacy page, `www.antece.com/taiweian/privacy/` (the file
`taiweian/privacy/index.html`). That page opens without a password, is never recorded, and says
what is recorded and where; change its text there if what the site records changes. On it, a
visitor can turn recording off for their browser: their earlier rows are deleted and nothing more
is sent from that browser (until its site data is cleared). A page or blog post (not the flowchart
homepage) with `public: true` at the top opens without the login and is not recorded. Without the
login lines nothing is recorded, as there is then no login page to say so.

To read the records: open `www.antece.com/taiweian/visits/` (log in first), and type the viewer key
once. The key is `KEY` in the Apps Script of that sheet (Extensions → Apps Script). The sheet itself
has the same rows. `visit_log:` in `_data/taiweian.yml` is the address the pages send to; leave it
empty to stop recording.

Setting up the records (once, already done if `visit_log:` has an address): open the sheet,
Extensions → Apps Script, paste the code you were given (Code.gs) over what is there and save. Then
Deploy → New deployment → type Web app, Execute as: Me, Who has access: Anyone (not "Anyone with a
Google account", or the pages cannot send), Deploy, and allow it. Put the web app address, the one
ending in `/exec`, in `visit_log:`. After changing the code later (for example a new `KEY`):
Deploy → Manage deployments → Edit → Version: New version → Deploy, so the address keeps working
with the new code.

Keep in mind: the login keeps casual visitors out, but it does not encrypt anything. The text is still
in the page source, the pictures open by their own address, and this repository is public. Anyone who
looks at the page source can also send made-up rows to the records.

## Change the flowchart (the homepage)

Visitors switch between two views at the top left: 大图 (one big map, the default) and 分章
(five chapters, 00 to 04). Both show the same content (except nodes with `only: "chapters"`), so you
only edit it once. The page
remembers each visitor's choice.

The big map has two styles of its own: 时间线 (timeline, the default) and 分支 (branches). Both
show every node of the map.

Everything is one list of nodes in `_data/taiweian_flow.yml`. The comment at the
top of that file lists every field a node can have. To add a node, copy one that looks like
what you want, give it a new `id`, and set `from` to the id of the node it should come after.

The text a visitor reads after clicking a node: `text` (one line), `what` ("What it is") and
`skills` ("Skills I learned": a list of short lines). The longer story of what I did, its bullet
`points` and the extra photos go in a details node right after the item: a `step` with
`sub: "详情 · Details"` (see `honglitronic-more`). To link straight to a node, use
`www.antece.com/taiweian/#its-id`.

The `chapters:` list at the top of the file names the chapters and says which node each one
starts at (`head`). Those names are also the branch names on the map. A node with
`only: "chapters"` is left out of the map (the Prologue chapter's menu works this way).

### The timeline

One main line runs through everything, with a heading for each year. Every node of the map is on
it:

- A node with `when: "2024-06"` sits at its date (`"2024"`, `"2024-06"` or `"2024-06-12"`). Add
  `until: "2025-03"` for a period, or `until: "now"` if it is still going on. `when: "?"` puts it at
  the end as undated, and `when: "now"` puts it on the Today heading.
- A node without a date comes right after the node in its `from`, so the nodes after a dated one
  make a small tree, as on the branches. (`along: "its-id"` puts it after another node instead.)
- A branch's first node without a date (Work, UC Berkeley, Projects, Markets, Hardware, ...) goes
  in front of the earliest dated node in that branch.

The year headings come from the dates. `role:` is the job title shown under a node on the timeline.
Next and Previous in the panel step through the timeline in order and pass over links. Time is
not to scale.

### Password-locked nodes

A node with `kind: "lock"` shows a red padlock and `[...]`. Its title, text, skills and links are
encrypted, so they cannot be read from the page source without the password. Nodes sealed with
the same password open together: the four lab manuals share one, and the node `jobs` has its own.
A password is remembered until the browser tab is closed.

To change what a lock node opens, or the password: open `taiweian/_locktool.html` on your
computer (it is never published), type the password and the `salt` from the top of
`_data/taiweian_flow.yml`, edit the JSON, press **Seal**, and paste the result into the
node's `sealed:` line. If you change the salt, seal every lock node again; if you change a
password, seal again the nodes that use it.

Keep in mind: anyone who knows the password can read the locked text, and people can share
it. The lock keeps things out of casual view and out of search engines; it is not a vault.

Pictures for the chart go in `taiweian/img/pf/`:

- `name.webp`: a lighter copy of a photo, used in a node's `photos:` list (the detail panel).
- `full/name.jpg`: the original photo under the same name, for the full-size viewer. Every
  photo in a `photos:` list needs one.
- `name-t.webp`: a 480 x 240 thumbnail, used by a node's `thumb:` (start, scene, end and link nodes).

Write the names in the yml without the `.webp` / `-t.webp` ending. File names are
case-sensitive on the live site, so keep them lowercase.

The picture shown when the link is shared (LinkedIn, messages) is
`taiweian/img/pf/cover-og.jpg` (1200 x 630).

## Background music

The ♪ button at the bottom right of the homepage turns music on and off. It starts off; a
visitor who turns it on hears it again on the next visit, from their first click (browsers do
not allow sound before that).

With no music file set, it plays soft ambient music made in the browser. To use your own
song instead, upload an `.mp3` into `taiweian/audio/` (keep it small, a few MB) and set
`bgm: "/taiweian/audio/your-file.mp3"` in `_data/taiweian.yml`. Use only music you have the
right to put on a public website.

## Do not touch (the company page)

- `index.html`, `CNAME`, `img/`, the logo files: these are the company page. The opening
  animation on it (the `intro` blocks in `index.html`) plays once per browser tab.
- The same animation opens your personal page, also once per browser tab. Its copy is in
  `taiweian/intro.css` and `_layouts/taiweian-flow.html`; a change to one page does not change the other.
- `_config.yml` and `_layouts/` control how the personal pages are built. Change them only if you know why.

If something you change breaks the build, GitHub keeps showing the last working version of
the whole site, so the company page stays online. Check the **Actions** tab on GitHub to see the error.
