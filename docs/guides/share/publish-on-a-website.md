# Publish on a website

Put an [[guides/share/export-a-site|exported hub]] online, as a website of its own or as a part of a page that you already have.

> [!note] Picture: malachite-publish-on-a-website-embed
> **Shows:** a book inside a page of another website.
> **State:** the site exported from the hub *Rig guide* of the tutorial *Publish a book*, in a folder `guide` beside the HTML page of this task, whose own header says *Furuta Lab*; both served by `python3 -m http.server`; the page opened in a browser at 1440 × 900.
> **Crop:** the browser's page.
> **Alt:** A web page with a dark blue header, and below it the contents and a page of the book.
> **Caption:** The blue header belongs to the website. Everything below it is the book.

## As a website of its own

Copy the exported folder to a web server, and open its address. No program has to run there, so the web space of a university or a free host for static pages is enough. The pages find each other from any address: the folder works at `https://example.org/` as well as at `https://example.org/lab/rig-guide/`.

After a change, export the hub again and copy the folder again.

## Inside a page of your website

You can also show the book below your own header. In this example the exported folder is at `/guide/` on the server:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Furuta Lab</title>
    <style>
      body { margin: 0; font-family: Georgia, serif; }
      header { padding: 16px 24px; background: #123a5a; color: white; font-size: 22px; }
    </style>
    <script type="module" src="/guide/reader.js"></script>
  </head>
  <body>
    <header>Furuta Lab</header>
    <malachite-reader src="/guide/" page="rig/wiring"
      style="height: calc(100vh - 60px)"></malachite-reader>
  </body>
</html>
```

The script comes from the exported folder. The element `malachite-reader` draws the book: `src` is the folder, and `page` is the page that opens first. Leave `page` out, and the book opens at its beginning. Without a height of your own the element is 640 pixels high.

Your page and the book don't change each other's look. Links inside the book stay in the element, and links to other websites open in a new tab.

## Where scripts aren't allowed

Many systems for websites let you add a frame but no script. Use the address of a page with `?embed` at its end:

```html
<iframe src="/guide/rig/wiring.html?embed" style="width: 100%; height: 80vh; border: 0"></iframe>
```

With `?embed&bare` the frame shows the page alone, without the bar and the contents.

## Show one chapter

Add `chapter` to show one folder of the hub as a small book of its own. This line gives *The rig* with its three pages:

```html
<malachite-reader src="/guide/" chapter="rig" title="The rig"></malachite-reader>
```

[[reference/site-export#the-reader-element|Site export]] lists all attributes. They work behind `?embed` as well, for example `rig/index.html?embed&chapter=rig`.

## Publish with every change

If your hub is in a Git repository, let the server do the export. [[technical/docs-and-ci#check-it-on-github|Build an app's guide]] has a GitHub action that checks a hub and exports it each time you push.

## Troubleshooting

| Problem | Cause and fix |
| --- | --- |
| The element stays empty | Look into the console of the browser. If the book is on another server than your page, that server must allow it with the header `Access-Control-Allow-Origin`. A frame works without. |
| The pages show, but without the search | They were opened as files. Put the folder on a web server, or [[guides/share/export-a-site#show-it-on-your-computer\|start a small one]]. |

## See also

- **Topics:** [[guides/share/export-a-site|Export a hub as a website]], [[guides/share/read-a-hub|Read a hub as a book]]
- **Examples:** [[tutorials/publish-a-book|Publish a book]]
- **Reference:** [[reference/site-export|Site export]], [[reference/reader-settings|Reader settings]]
