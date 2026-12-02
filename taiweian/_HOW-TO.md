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
4. Paste this at the top, then write your post below it:

   ```
   ---
   title: "My first PCB"
   ---

   Your first paragraph. It is also the preview on the blog list.

   ## A heading

   More text. **Bold**, *italic*, [a link](https://example.com).

   - a list item
   - another item
   ```

5. Click **Commit changes**. The post is live in about 1 to 2 minutes.

Writing in Chinese? Add `lang: zh-CN` under the title line.

Pictures: upload them into the `taiweian/img/` folder, then write
`![what the picture shows](/taiweian/img/photo.jpg)` in your post.

To hide a post again, delete its file (or move it out of `_posts`).

## Change your name, bio or links

Edit `_data/taiweian.yml` (at the top of the repo): `name`, `full_name`, `bio`, and the
links shown at the top right of the homepage. Each link has only a `title` and a `url`.

## Change the homepage chapters (the flowchart)

Everything on the chart is in `_data/taiweian_flow.yml`. The comment at the top of that
file lists every field a node can have. To add a node, copy one that looks like what you
want, give it a new `id`, and set `from` to the id of the node it should come after.

Pictures for the chart go in `taiweian/img/pf/`:

- `name.webp`: a full-size photo, used in a node's `photos:` list (the detail panel).
- `name-t.webp`: a 480 x 240 thumbnail, used by a node's `thumb:` (start, scene and end nodes).

Write the names in the yml without the `.webp` / `-t.webp` ending. File names are
case-sensitive on the live site, so keep them lowercase.

The picture shown when the link is shared (LinkedIn, messages) is
`taiweian/img/pf/cover-og.jpg` (1200 x 630).

## Do not touch (the company page)

- `index.html`, `CNAME`, `img/`, the logo files: these are the company page.
- `_config.yml` and `_layouts/` control how the personal pages are built. Change them only if you know why.

If something you change breaks the build, GitHub keeps showing the last working version of
the whole site, so the company page stays online. Check the **Actions** tab on GitHub to see the error.
