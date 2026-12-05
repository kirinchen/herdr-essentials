---
name: k-chan-make
description: 幫使用者做一隻新的 k-chan 角色(agent 醬)並掛到這個 Space:畫出 idle / working / blocked / done 四個狀態的動畫、寫台詞、打包成角色包、裝好、讓它跳出來。使用者說「幫我做一隻 X 當 agent 醬」「換一隻角色」「做角色動畫」「把這張圖 / 這個模型做成 k-chan」時用。三條路:2D 程式畫(預設,$0)、AI 影片(用使用者自己的 key,要花錢)、Unity(使用者自己的 Unity 與模型)。
---

# k-chan-make:做一隻角色,掛上桌面

角色包是一個資料夾:`character.json` + 每個狀態的動畫檔(+ 選用的聲音)。做好後用 `add-character` 檢查、裝進去、套到這個 Space,
再 `show --here` 讓它跳出來給使用者看。**不論走哪條路,最後兩步都一樣。**

```bash
W="node ${CLAUDE_PLUGIN_ROOT}/watch.mjs"
$W get                                            # 先確定這個資料夾的 Space 開了 Chan(exit 2 = 請使用者 Space 右鍵 → Enable Chan)
$W add-character /tmp/k-chan-shiba --id shiba --use   # 檢查 + 安裝 + 套到這個 Space(有問題會逐條列出、exit 1)
$W show --here                                    # 讓角色跳出來
$W characters                                     # 已裝的角色;換回去:$W set --character cat
```

## 先問一句(只問一次)

做什麼角色、走哪條路。使用者沒指定路線 → **走 2D 程式畫**(免費、幾分鐘、不用任何 key)。
另外兩條要花使用者的錢或要他自己的軟體 / 素材,**動手前先講清楚門檻與花費,等他說好**。

| 路線 | 要什麼 | 花費 / 時間 | 效果 |
|---|---|---|---|
| A. 2D 程式畫(SVG + CSS) | 什麼都不用 | $0,約 5–15 分鐘 | 扁平卡通;眼睛 / 頭可以跟著滑鼠轉 |
| B. AI 影片(圖轉影片) | 使用者自己的影片 API key(例如 fal 上的 MiniMax 圖轉影片)+ 一張角色圖 + `ffmpeg`、`rembg` | 每段 5 秒約 $0.25,四狀態約 $1–2.5;生成一段要幾分鐘 | 動作最自然;但會「加戲」(prompt 提到筆電,畫面就冒出筆電),要重生 |
| C. Unity | 使用者自己裝的 Unity + 自己準備的模型與動畫(Asset Store 買的、自己做的) | 看素材;第一次設定約 1–2 小時 | 3D 渲染、全身;**k-chan 不附任何模型或動畫** |

## character.json

```json
{
  "name": "柴犬",
  "madeBy": "k-chan-make(2D 程式畫)",
  "states": {
    "idle":    { "describe": "坐著搖尾巴", "anim": "anim/idle.svg",    "lines": ["汪?", "今天也一起加油"] },
    "working": { "describe": "埋頭打字",   "anim": "anim/working.svg", "lines": ["{name} 努力中…"] },
    "blocked": { "describe": "歪頭困惑",   "anim": "anim/blocked.svg", "lines": ["{name} 卡住了,來幫我看一下?"] },
    "done":    { "describe": "跳起來揮手", "anim": "anim/done.svg",    "lines": ["{name} 做好了!快來看~"] }
  }
}
```

- 四個狀態都要有 `anim`(少了會顯示預設女生);`lines` 一行一句,`{name}` 換成 terminal 名字。
- 選用的反應狀態(有就用,沒有就跳一下):`eat`(🐟 餵食)、`pet`(✋ 摸摸 / 滑鼠停在身上)、`poke`(被點)、`move`(走去通知時,往右的圖)、`drag`(被拖著)。
- `anim` 兩種寫法:
  - 自己會動的檔:`"anim/idle.svg"`、動畫 `.webp` / `.gif` / `.png`。
  - 精靈圖(一張圖排滿格子,左到右、再下一列):`{ "file": "anim/idle.webp", "frames": 24, "frameWidth": 256, "frameHeight": 256, "fps": 12 }`。
  - 一次性的動作(播完停在最後一格):加 `"loop": false`。
- 聲音(選用):`"voice": ["voice/idle-1.wav"]`(.ogg/.wav/.mp3/.m4a);沒有就用合成的說話聲。
- 每個檔 ≤ 4 MB,路徑都在資料夾裡面。格子高寬比 > 1.15(直式全身)會自動用比較高的視窗。
- 包放在**使用者 repo 以外**(例如 `/tmp/k-chan-<id>/`),`add-character` 會複製進 k-chan 自己的資料夾;不要 commit 進使用者的專案。

## A. 2D 程式畫(預設)

寫一支 `make.mjs`(或 Python)產生四個 SVG + `character.json`:共用同一個身體畫法,每個狀態換表情、姿勢和 CSS `@keyframes`。

- 參考現成的貓:`${CLAUDE_PLUGIN_ROOT}/../../data/k-chan/characters/cat/`(`anim/*.svg`、`character.json`)—— 先讀一兩個 SVG 看結構。
- SVG:`viewBox="0 0 240 216"` 左右,角色站在下緣;動畫只用內嵌 `<style>` 的 CSS(`transform`、`opacity`)。
- 會被拿掉的東西(安全過濾):`<script>`、`<foreignObject>`、`<image>`、`<use>`、`<a>`、任何 `on*` 屬性與 `href`、CSS 的 `url()` 和 `@import`。漸層用 `fill="url(#g)"` 屬性可以。
- 跟著滑鼠(選用):頁面在角色上設 `--gx` / `--gy`(-1…1),例如
  `.look{transform:translate(calc(var(--gx,0)*5px),calc(var(--gy,0)*3px));transition:transform .18s}`,把頭 / 眼睛包在 `<g class="look">`。
- 四個狀態要一眼看得出差別:idle 慢呼吸 / 眨眼 / 搖尾,working 有道具(筆電、鍵盤)和快節奏,blocked 問號 / 冒汗 / 歪頭,done 跳起來 / 揮手 / 星星。
- 做完先自己看:用瀏覽器或 `rsvg-convert` / ImageMagick 把每個 SVG 轉成 PNG 看一眼,有怪的修掉再裝。

## B. AI 影片(要使用者同意花費)

1. 一張角色正面全身圖(使用者給;沒有就先用 A 畫一張再轉)。
2. 圖轉影片,每個狀態一段:**首幀和尾幀都給同一張圖** → 循環頭尾接得起來(done 只給首幀,播一次)。prompt 只寫動作,不要提畫面上沒有的物件。
   key 從使用者的環境變數讀(例如 `FAL_KEY`),**不要叫使用者把 key 貼進對話**;每生一段前先說這段多少錢。
3. 抽格去背:`ffmpeg -i idle.mp4 -vf fps=10,scale=300:300 f/%04d.png` → `rembg p f out`(或其他去背工具)。
4. 合成動畫 WebP(保留透明):`ffmpeg -framerate 10 -i out/%04d.png -c:v libwebp -lossless 0 -q:v 80 -loop 0 anim/idle.webp`,檔案 > 4 MB 就降解析度或格數。
5. `character.json` 用自己會動的寫法(`"anim": "anim/idle.webp"`,done 加 `"loop": false`)。

## C. Unity(使用者的 Unity、使用者的模型)

只在使用者已經有 Unity 和模型時走;**不要替使用者下載、登入或購買素材**,素材授權也是他的事(大多只允許分享渲染結果,不能把模型放進公開 repo)。

1. 一個錄製場景:角色放中間、固定攝影機(全身或半身)、背景單色;每個狀態指定一段動畫(Animator / Animation clip)。
2. 用 Editor 腳本固定時間步長逐格播放,每格 `RenderTexture` → `ReadPixels` 存 PNG。透明度:同一格各錄**黑底一張、白底一張**,用兩張的差算出 alpha(邊緣和半透明都準),比單色去背乾淨。
3. 所有狀態用同一個裁切框(全部格子畫到範圍的聯集),角色大小才一致;縮成每格 256×256(半身 / 動物)或 256×336(全身)。
4. 排成精靈圖 WebP(左到右、6 欄一列),`character.json` 寫 `frames` / `frameWidth` / `frameHeight` / `fps`。
5. 常見坑:新版 Unity 打開舊素材(shader 變粉紅、SpringBone 抖)要先修;動畫頭尾不接 → 淡入開頭或錄 2–3 圈取一段;翅膀 / 長尾巴出框可以接受,臉要夠大(至少約 40px)。

## 收尾

1. `add-character … --use` → 照它列的問題修到沒錯(`note:` 是提醒,可以留著)。
2. `show --here`,請使用者看一眼;再用 `state working` / `state blocked` / `state done`(做完 `state --clear`)讓他看其他狀態,或請他按 Chan config 的 ▶ 預覽。
3. 用兩三句話回報:走哪條路、花了多少、包放在哪、怎麼換回原本的角色(`set --character <原本的>`)。

## 規矩

- 預設 $0 路線;要花錢的步驟每一步先說價錢、等同意。key 只從環境變數讀,不印、不寫進檔案。
- 不上網抓別人的圖 / 模型當素材;要用就是使用者給的或你畫的。
- 角色包不放進使用者的 repo(除非他要):Space 的 `.k-chan/` 資料夾會蓋過這裡設的角色。
