# Publish on a website

Use this to put an exported hub on your own site, or inside one of its pages.

> [!note] Picture: malachite-publish-on-a-website-embed
> **Shows:** a book inside a page of another website.
> **State:** the site exported from the hub *Rig guide*, shown in the HTML page of this task, whose own header says *Furuta Lab*; both served by `python3 -m http.server`.
> **Crop:** the browser's page.
> **Alt:** A web page with its own header, and below it the contents and a page of the book.
> **Caption:** The header is the website's own. Everything below it is the reader.

1. [[guides/share/export-a-site|Export the hub as a site]].
2. Copy the folder to your web server.
3. To show the reader inside a page, add the script and the element:

```html
<script type="module" src="/guide/reader.js"></script>
<malachite-reader src="/guide/" page="stations/wiring" style="height:100vh"></malachite-reader>
```

The reader fills the element. Its look does not leak into your page, or yours into it.

## Variations

- **Where no script can run:** use a frame on an exported page with `?embed`. `?embed&bare` shows the page alone.

```html
<iframe src="/guide/stations/wiring.html?embed" style="width:100%;height:100vh;border:0"></iframe>
```

- **One chapter:** add `chapter="stations"`.
- **Automatically:** [[technical/docs-and-ci|Docs and CI]] has a GitHub action that exports and checks a hub.

The attributes are in [[reference/site-export|Site export]].

## If it doesn't work

- **The element shows nothing from another site:** that server must allow your page to read it (`Access-Control-Allow-Origin`). A frame needs nothing.

## See also

- [[reference/reader-settings|Reader settings]]
