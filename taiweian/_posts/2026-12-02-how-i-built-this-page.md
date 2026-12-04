---
title: "How I built this page"
title_zh: "我是怎么搭起这个网页的"
description: "From a page of links to a game-style flowchart: how www.antece.com/taiweian was built."
description_zh: "从一个链接页到游戏式流程图：www.antece.com/taiweian 的搭建过程。"
---

<div class="lang lang-en" lang="en" markdown="1">

The [personal page](/taiweian/) you are looking at is a chapter flowchart in the style of *Detroit: Become Human*. From the first idea to the version I'm writing about, it took about 17 hours. I asked for features, set the direction and checked the content; an AI coding assistant wrote most of the code. This post is how it got to where it is now.

![The branch view of the big map](/taiweian/img/pf/site-branches.webp)

## First, where to put it

antece.com was a company website hosted on GitHub Pages. I wanted my personal page on the same domain without touching the company page.

There were two options: a personal subdomain, or a subpath like `/taiweian`. I chose the subpath, because it needs no DNS changes, only new files in the same repository. The company home page has no Jekyll front matter, so the site build copies it out as it is, and the two sides never affect each other.

## Version one: a link page and a blog

On the evening of December 1 the first version went live: a page with a profile picture and link buttons, plus this blog.

One small hiccup: I opened the address and nothing loaded. At that point it only existed as a local preview and had not been published yet.

## Turning it into a flowchart

The link page worked, but I wanted a map people could explore. So I handed over a screenshot of a chapter screen from *Detroit: Become Human* and my portfolio PDF, and asked for an interface as close to the game as possible.

The PDF has 36 pages and 68 photos. The text and photos were pulled out of it and arranged into five chapters: Prologue, Research, Work, Berkeley and Projects. The page has:

- A grey background with large triangles, slanted thumbnails and white right-angle connecting lines
- Nodes turn blue once visited, with exploration progress shown in the top-left corner
- Opening a node slides in a panel on the right with photos, a description and links
- You can drag and zoom, and every node has its own URL

Before 8 p.m. that night, the flowchart was live. Before publishing I also went through it once for privacy, blurring what needed blurring and removing what needed removing.

## Then round after round of changes

- **Photos**: at first the pictures in the panel were cropped; later they were shown in full, with a "view full size" option.
- **Big map and chapters**: the five chapters were merged into one big map, with a switch back to separate chapters, and old links still work.
- **Password lock**: after checking my school's copyright rules, I stopped publishing the lab manuals openly and put them behind password-protected nodes.
- **Intro animation**: built first for the company home page, then brought over to the personal page; it plays only once per browser tab.
- **Content**: added nodes such as learning PCB design and a small 5 V to 3.3 V board.

New features brought new problems. When the intro animation first went live, pressing Esc to skip it also closed a panel that had just opened, and on phones a tap to skip could open the node underneath. These were only found after going live, and then fixed.

## The timeline

The next morning the big map got another view: a single line laid out by the dates on my résumé. The first version still had groups; later they were removed, leaving one main line from 2021 to today, with years as large headings like `[ 2022 ]`.

![The timeline view of the big map](/taiweian/img/pf/site-timeline.webp)

When publishing, GitHub's build service also had an outage. The first build failed, and the page went live only after a short wait.

## How it works

The site has no backend and uses no front-end framework.

1. Every node is written in one YAML file; there are 70 now.
2. After a push to GitHub, Jekyll turns it into JSON inside the page. Changes usually show up in a minute or two.
3. JavaScript in the browser works out the tree layout from "which node this one follows" and the timeline position from the dates, then draws the nodes and lines.
4. Your browsing progress is saved only in your own browser.
5. Locked nodes are encrypted before they go into the page, and only unlock in the browser when the right password is entered.

The branch, chapter and timeline views share the same data, so most content only has to be changed once.

## What I learned

- **Ship a simple version first.** The link page worked that same night, and every step after that was a change to something that already worked.
- **A reference picture beats a description.** One game screenshot explained the whole style.
- **Keep content separate from the page.** Adding a node is a few lines of text, with no code to touch.
- **Always check the live site after publishing.** A working local preview does not mean the live site works.

If you haven't looked around yet, start with the [flowchart](/taiweian/), or go straight to the [timeline](/taiweian/#timeline).

</div>

<div class="lang lang-zh" lang="zh-CN" markdown="1">

你现在看到的[个人主页](/taiweian/)，是一张《底特律：变人》风格的章节流程图。从提出想法到写这篇文章时的版本，前后大约 17 个小时。我提需求、定方向、把关内容，代码主要由 AI 编程助手完成。这篇记录它是怎么一步步变成现在这样的。

![大图的分支样式](/taiweian/img/pf/site-branches.webp)

## 先解决放在哪里

antece.com 本来是公司官网，放在 GitHub Pages 上。我想让个人主页也用这个域名，但不能影响公司页。

可选的办法有两个：开一个个人子域名，或者用 `/taiweian` 这样的子路径。我选了子路径，因为不用动 DNS，只要在同一个仓库里加文件。公司首页没有 Jekyll 文件头，生成网站时会原样输出，两边互不影响。

## 第一版：链接页加博客

12 月 1 日傍晚，第一版上线：一个带头像和链接按钮的页面，加上这个博客。

中间有个小插曲：我打开网址发现打不开，原来那时只有本机预览，还没有发布。

## 改成流程图

链接页能用，但我想要一张能探索的图。于是我给了一张《底特律：变人》的章节截图，还有我的作品集 PDF，要求界面尽量做得一样。

PDF 有 36 页、68 张照片。文字和照片从里面提取出来，再整理成五章：序章、研究、工作、伯克利、项目。页面上有：

- 灰色背景和大三角形，斜切的缩略图，白色直角连线
- 点过的节点变蓝，左上角显示探索进度
- 点开节点，右侧滑出照片、说明和链接
- 可以拖动、缩放，每个节点都有自己的网址

当晚 8 点前，流程图上线了。发布前还专门检查了一遍隐私，该打码的打码，该删的删。

## 接着一轮一轮改

- **照片**：一开始面板里的图会被裁切，后来改成完整显示，并加了“放大原图”。
- **大图和分章**：五章合成一张大图，也可以切换回分章，旧链接仍然有效。
- **密码锁**：查了学校的版权规定之后，实验手册不直接公开，改成了需要密码的节点。
- **入场动画**：先做给公司首页，再搬到个人主页，每个浏览器标签页只播一次。
- **内容**：补了 PCB 学习、5 V 转 3.3 V 的小板子等节点。

新功能也带来了新问题。比如入场动画刚上线时，按 Esc 跳过会把刚打开的面板一起关掉，手机上点一下跳过还可能误开下面的节点。这些都是上线后才查出来、再修好的。

## 时间线

第二天上午，大图多了一种样式：按我简历上的时间排成一条线。第一版还有分组，后来去掉了，改成一条主线从 2021 年连到今天，年份用 `[ 2022 ]` 这样的大标题。

![大图的时间线样式](/taiweian/img/pf/site-timeline.webp)

发布时还碰上 GitHub 的构建服务出故障，第一次没生成成功，等了一会儿才上线。

## 它是怎么运作的

网站没有后端，也没有用前端框架。

1. 所有节点写在一个 YAML 文件里，现在有 70 个。
2. 推送到 GitHub 后，Jekyll 把它转成 JSON 写进网页，一般一两分钟生效。
3. 浏览器里的 JavaScript 根据“这个节点接在谁后面”算出树形位置，根据日期算出时间线位置，再画出节点和连线。
4. 浏览进度只存在你自己的浏览器里。
5. 上锁的节点是加密后再放进网页的，输对密码才在浏览器里解开。

分支、分章和时间线用的是同一份数据，所以大部分内容只要改一次。

## 我学到的

- **先发布一个简单的版本。** 链接页当晚就能用，之后的每一步都是在能用的东西上改。
- **给参考图比描述有用。** 一张游戏截图，就把风格讲清楚了。
- **内容和页面分开。** 加一个节点只要加几行文字，不用碰代码。
- **发布后一定要看线上。** 本机预览正常，不等于线上正常。

如果你还没逛过，可以从[流程图](/taiweian/)开始，或者直接看[时间线](/taiweian/#timeline)。

</div>
