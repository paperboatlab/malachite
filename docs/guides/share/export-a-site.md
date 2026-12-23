# Export a hub as a website

Use this to make a folder of web pages from a hub.

1. Press {kbd}`Ctrl K`, then choose **Export hub as a site…**.
2. Choose an empty folder outside the hub. The next export of this hub uses the same folder.
3. Press **Open in browser** on the notification.

The pages work on any static web server, from any path. Only what the pages show is copied. Nothing from `.paperboat/` goes out.

## Variations

- **Without a window:** `paperboat hub site <hub> <folder>`.
- **Check for broken links:** add `--check`. See [[reference/site-export|Site export]].
- **Leave things out:** set **Hidden** in {menu}`Settings > Hub > Reader`.

## If it doesn't work

- **The folder is refused:** it is inside the hub, or holds files that no export made.
- **Search does not work from `file://`:** serve the folder, for example with `python3 -m http.server --directory <folder> 8000`.

## See also

- [[guides/share/publish-on-a-website|Publish on a website]]
- [[reference/site-export|Site export]]
