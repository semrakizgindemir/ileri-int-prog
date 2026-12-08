import base64, pathlib
root = pathlib.Path(__file__).parent
nm = root.parent / "node_modules"
def font(family, files, rng, weight):
    out = ""
    for f, r in zip(files, rng):
        b = base64.b64encode((nm / f).read_bytes()).decode()
        out += f'@font-face{{font-family:"{family}";font-style:normal;font-weight:{weight};font-display:swap;src:url(data:font/woff2;base64,{b}) format("woff2");unicode-range:{r}}}\n'
    return out
LAT = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD,U+25B6,U+25B8,U+2713,U+2717"
EXT = "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF"
fonts = (
  font("Press Start 2P", ["@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2", "@fontsource/press-start-2p/files/press-start-2p-latin-ext-400-normal.woff2"], [LAT, EXT], "400")
  + font("Pixelify Sans", ["@fontsource-variable/pixelify-sans/files/pixelify-sans-latin-wght-normal.woff2", "@fontsource-variable/pixelify-sans/files/pixelify-sans-latin-ext-wght-normal.woff2"], [LAT, EXT], "400 700")
  + font("Space Grotesk", ["@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2", "@fontsource-variable/space-grotesk/files/space-grotesk-latin-ext-wght-normal.woff2"], [LAT, EXT], "300 700")
  + font("JetBrains Mono", ["@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", "@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-ext-wght-normal.woff2"], [LAT, EXT], "100 800")
)
css = (root / "parts/common.css").read_text().replace("{{FONTS}}", fonts)
dino = (root / "parts/dino.js").read_text()
for name in ("intro", "palettes"):
    html = (root / f"{name}.tpl.html").read_text().replace("{{COMMON_CSS}}", css).replace("{{DINO_JS}}", dino)
    (root / f"{name}.html").write_text(html)
    print(name, len(html) // 1024, "KB")
