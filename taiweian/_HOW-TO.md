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

Edit `_data/taiweian.yml` (at the top of the repo). Each link has a title, a short note,
an address and an icon. Your photo: upload it to `taiweian/` and write its file name
after `avatar:`.

## Do not touch (the company page)

- `index.html`, `CNAME`, `img/`, the logo files: these are the company page.
- `_config.yml` and `_layouts/` control how the personal pages are built. Change them only if you know why.

If something you change breaks the build, GitHub keeps showing the last working version of
the whole site, so the company page stays online. Check the **Actions** tab on GitHub to see the error.
