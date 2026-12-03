# k-chan(agent 醬)設計討論

> 討論中的草稿(Tide #300)。角色本身(長相、個性、聲音)由 #297 定,這份只管 **mod 的格式與互動**。
> 這個 repo 是公開的:這裡只寫設計,角色素材與私人設定都在 App home,不進 git。
>
> **2026-12-03 Kirin 定:角色雙向找。** Space 的 repo 有 `.k-chan/character.json` 就用 repo 的(角色跟著 repo 走,例:game-lab = Dito、seamount = Moni),沒有才用 App home(Space 自己選的角色 → 全域角色)。個人設定(開關、背景、透明度、設定視窗改的狀態)永遠留在 App home、疊在上面;設定視窗不寫 repo。別台機器的 Space 由 watcher 經 `hc exec` 複製到 `repo-cache/`。錄好的台詞:`lines` 與 `voice` 數量相同時一一對應。

## 已定

| 題目 | 決定 |
|---|---|
| 互動 | 角色跟著 agent 狀態反應,**也**能直接對角色打字 / 說話 |
| 幾隻 | 先共用一隻,跟著目前聚焦的 terminal 換狀態 |
| repo | 留在 herdr-essentials,開新包 `k-chan/`(依賴 k-float,跟 k-note 一樣) |
| 顯示 | 桌面浮動小窗(k-float,置頂、無邊框;目前沒去背,會有方形底色),可以自己拖位置,見第 2 節 |
| 形象 | VRM(three.js + `@pixiv/three-vrm`,MIT) |
| 角色 | 跟 #297 共用;#300 先用占位模型 |
| 聲音 | k-float 頁面能直接播(不用點擊);webview 沒有 TTS、麥克風、語音辨識 → 要另做 |
| 3D | k-float 頁面有 WebGL 2(實體桌面與測試環境都驗過) |

## 1. 放在這個 repo 嗎?(已定)

**已定(Kirin 2026-11-30):留在這裡,開一個新包 `k-chan/`。**

```excalidraw
{
  "type": "excalidraw",
  "version": 2,
  "source": "k-chan-design",
  "elements": [
    {
      "id": "iK2ZWeqhFWCEPyYngFb5",
      "type": "rectangle",
      "x": 20,
      "y": 20,
      "width": 760,
      "height": 330,
      "angle": 0,
      "strokeColor": "#868e96",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b001",
      "roundness": {
        "type": 3
      },
      "seed": 1674216078,
      "version": 1,
      "versionNonce": 1858720391,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "MWXaSCrUZoL8g5ubbbPI",
      "type": "text",
      "x": 32,
      "y": 28,
      "width": 380.0,
      "height": 20.0,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b002",
      "roundness": null,
      "seed": 39534912,
      "version": 1,
      "versionNonce": 1637259728,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "herdr-essentials repo(公開)",
      "originalText": "herdr-essentials repo(公開)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "RnBUbHoWC8FJowoRoWD8",
      "type": "rectangle",
      "x": 50,
      "y": 70,
      "width": 300,
      "height": 110,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#e7f5ff",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b003",
      "roundness": {
        "type": 3
      },
      "seed": 1244602539,
      "version": 1,
      "versionNonce": 92297590,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "A16J7PglOU3shVv5UTG7",
          "type": "text"
        },
        {
          "id": "8GAF0wAwaIINYNvDMbZo",
          "type": "arrow"
        },
        {
          "id": "rhZNlwsekkqH8kQrPTsD",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "A16J7PglOU3shVv5UTG7",
      "type": "text",
      "x": 58,
      "y": 95.0,
      "width": 284,
      "height": 60.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b004",
      "roundness": null,
      "seed": 1812935770,
      "version": 1,
      "versionNonce": 815398390,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "k-float 包\nfloat.js(SDK)\ntools/k-float(輔助程式)",
      "originalText": "k-float 包\nfloat.js(SDK)\ntools/k-float(輔助程式)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "RnBUbHoWC8FJowoRoWD8",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "tsL4F28GzL2cEpVZzAQl",
      "type": "rectangle",
      "x": 50,
      "y": 220,
      "width": 300,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#f8f9fa",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b005",
      "roundness": {
        "type": 3
      },
      "seed": 1576784850,
      "version": 1,
      "versionNonce": 1609337232,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "fCQGgXkH1zxFUbEctT2N",
          "type": "text"
        },
        {
          "id": "8GAF0wAwaIINYNvDMbZo",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "fCQGgXkH1zxFUbEctT2N",
      "type": "text",
      "x": 58,
      "y": 245.0,
      "width": 284,
      "height": 40.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b006",
      "roundness": null,
      "seed": 1690497764,
      "version": 1,
      "versionNonce": 731644239,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "k-note\n(便利貼,已在用 k-float)",
      "originalText": "k-note\n(便利貼,已在用 k-float)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "tsL4F28GzL2cEpVZzAQl",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "kGoaXmI63JozGw82KwD6",
      "type": "rectangle",
      "x": 450,
      "y": 70,
      "width": 300,
      "height": 140,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#fff3cd",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b007",
      "roundness": {
        "type": 3
      },
      "seed": 1156546540,
      "version": 1,
      "versionNonce": 24520514,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "yY20948VGZiHXJnB8dE3",
          "type": "text"
        },
        {
          "id": "rhZNlwsekkqH8kQrPTsD",
          "type": "arrow"
        },
        {
          "id": "gnPucbaY7sUMuCzuzee6",
          "type": "arrow"
        },
        {
          "id": "0rfWCfPKPv8oy9tculuY",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "yY20948VGZiHXJnB8dE3",
      "type": "text",
      "x": 458,
      "y": 100.0,
      "width": 284,
      "height": 80.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b008",
      "roundness": null,
      "seed": 1566529389,
      "version": 1,
      "versionNonce": 858303753,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "k-chan 包(新)\nmods/k-chan/\nfloat.js 複本 + three.js\n+ three-vrm(MIT)",
      "originalText": "k-chan 包(新)\nmods/k-chan/\nfloat.js 複本 + three.js\n+ three-vrm(MIT)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "kGoaXmI63JozGw82KwD6",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "8GAF0wAwaIINYNvDMbZo",
      "type": "arrow",
      "x": 200.0,
      "y": 220,
      "width": 0.0,
      "height": -40,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b009",
      "roundness": {
        "type": 2
      },
      "seed": 761116572,
      "version": 1,
      "versionNonce": 776461327,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          0.0,
          -40
        ]
      ],
      "startBinding": {
        "elementId": "tsL4F28GzL2cEpVZzAQl",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "3fZJZ207qc18Ref3bCaW",
      "type": "text",
      "x": 206.0,
      "y": 190.0,
      "width": 146.29999999999998,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b010",
      "roundness": null,
      "seed": 1207730539,
      "version": 1,
      "versionNonce": 1071848708,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "複製 float.js",
      "originalText": "複製 float.js",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "rhZNlwsekkqH8kQrPTsD",
      "type": "arrow",
      "x": 450,
      "y": 140.0,
      "width": -100,
      "height": -15.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b011",
      "roundness": {
        "type": 2
      },
      "seed": 1382987044,
      "version": 1,
      "versionNonce": 2132424031,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -100,
          -15.0
        ]
      ],
      "startBinding": {
        "elementId": "kGoaXmI63JozGw82KwD6",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "EhbtyvAYmqgq5UGn9MB0",
      "type": "text",
      "x": 406.0,
      "y": 122.5,
      "width": 146.29999999999998,
      "height": 35.0,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b012",
      "roundness": null,
      "seed": 89413097,
      "version": 1,
      "versionNonce": 967974038,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "複製 float.js\n開窗交給輔助程式",
      "originalText": "複製 float.js\n開窗交給輔助程式",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "bzjcU9kCTGRBI1oOZSHC",
      "type": "rectangle",
      "x": 20,
      "y": 390,
      "width": 760,
      "height": 170,
      "angle": 0,
      "strokeColor": "#868e96",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b013",
      "roundness": {
        "type": 3
      },
      "seed": 958618561,
      "version": 1,
      "versionNonce": 131856677,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "zRKZuQOBdVti9n4dte2e",
      "type": "text",
      "x": 32,
      "y": 398,
      "width": 243.2,
      "height": 20.0,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b014",
      "roundness": null,
      "seed": 1333001621,
      "version": 1,
      "versionNonce": 1279384001,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "App home(不進 git)",
      "originalText": "App home(不進 git)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "VkAKqiaJ42cL0n95KDk0",
      "type": "rectangle",
      "x": 450,
      "y": 440,
      "width": 300,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#ebfbee",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b015",
      "roundness": {
        "type": 3
      },
      "seed": 160732175,
      "version": 1,
      "versionNonce": 1623363793,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "mwgnKR5BLmFg8QysGFbu",
          "type": "text"
        },
        {
          "id": "5rgYc0saNQafAh04Ycmp",
          "type": "arrow"
        },
        {
          "id": "gnPucbaY7sUMuCzuzee6",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "mwgnKR5BLmFg8QysGFbu",
      "type": "text",
      "x": 458,
      "y": 467.5,
      "width": 284,
      "height": 35.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b016",
      "roundness": null,
      "seed": 1727971463,
      "version": 1,
      "versionNonce": 1208396418,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "data/k-chan/characters/<id>/\ncharacter.json · model.vrm · voice/",
      "originalText": "data/k-chan/characters/<id>/\ncharacter.json · model.vrm · voice/",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "VkAKqiaJ42cL0n95KDk0",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "bkm2uZKYivBnrRg1y7Jw",
      "type": "rectangle",
      "x": 50,
      "y": 440,
      "width": 300,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#ebfbee",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b017",
      "roundness": {
        "type": 3
      },
      "seed": 2080906168,
      "version": 1,
      "versionNonce": 1007773002,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "eUcfikk6InrWvMG1qxvv",
          "type": "text"
        },
        {
          "id": "0rfWCfPKPv8oy9tculuY",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "eUcfikk6InrWvMG1qxvv",
      "type": "text",
      "x": 58,
      "y": 467.5,
      "width": 284,
      "height": 35.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b018",
      "roundness": null,
      "seed": 489252233,
      "version": 1,
      "versionNonce": 1250760153,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "data/k-chan/config.json\n(用哪位、音量、何時出聲)",
      "originalText": "data/k-chan/config.json\n(用哪位、音量、何時出聲)",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "bkm2uZKYivBnrRg1y7Jw",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "p38MX9T4FiLJXgucAey3",
      "type": "rectangle",
      "x": 830,
      "y": 440,
      "width": 150,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#f3d9fa",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b019",
      "roundness": {
        "type": 3
      },
      "seed": 632770587,
      "version": 1,
      "versionNonce": 536945009,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "vhNLY7yeKJoKf8rx5sKI",
          "type": "text"
        },
        {
          "id": "5rgYc0saNQafAh04Ycmp",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "vhNLY7yeKJoKf8rx5sKI",
      "type": "text",
      "x": 838,
      "y": 465.0,
      "width": 134,
      "height": 40.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b020",
      "roundness": null,
      "seed": 490983936,
      "version": 1,
      "versionNonce": 1966103992,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "#297\n角色名單與素材",
      "originalText": "#297\n角色名單與素材",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "p38MX9T4FiLJXgucAey3",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "5rgYc0saNQafAh04Ycmp",
      "type": "arrow",
      "x": 830,
      "y": 485.0,
      "width": -80,
      "height": 0.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b021",
      "roundness": {
        "type": 2
      },
      "seed": 1808239606,
      "version": 1,
      "versionNonce": 695869912,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -80,
          0.0
        ]
      ],
      "startBinding": {
        "elementId": "p38MX9T4FiLJXgucAey3",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "VkAKqiaJ42cL0n95KDk0",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "hCkRpkV2gB69yZI60sJq",
      "type": "text",
      "x": 769.4,
      "y": 463.0,
      "width": 53.199999999999996,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b022",
      "roundness": null,
      "seed": 2048742765,
      "version": 1,
      "versionNonce": 1350594306,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "交角色包",
      "originalText": "交角色包",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "gnPucbaY7sUMuCzuzee6",
      "type": "arrow",
      "x": 600.0,
      "y": 210,
      "width": 0.0,
      "height": 230,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b023",
      "roundness": {
        "type": 2
      },
      "seed": 1363005863,
      "version": 1,
      "versionNonce": 1957895164,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          0.0,
          230
        ]
      ],
      "startBinding": {
        "elementId": "kGoaXmI63JozGw82KwD6",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "VkAKqiaJ42cL0n95KDk0",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "hqnYNX5I3SEQwqlIntmp",
      "type": "text",
      "x": 606.0,
      "y": 315.0,
      "width": 13.299999999999999,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b024",
      "roundness": null,
      "seed": 1548179324,
      "version": 1,
      "versionNonce": 349476175,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "讀",
      "originalText": "讀",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "0rfWCfPKPv8oy9tculuY",
      "type": "arrow",
      "x": 600.0,
      "y": 210,
      "width": -400.0,
      "height": 230,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b025",
      "roundness": {
        "type": 2
      },
      "seed": 1300556177,
      "version": 1,
      "versionNonce": 1055909685,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -400.0,
          230
        ]
      ],
      "startBinding": {
        "elementId": "kGoaXmI63JozGw82KwD6",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "bkm2uZKYivBnrRg1y7Jw",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "vgINLZMfpobZpzerJ3eU",
      "type": "text",
      "x": 406.0,
      "y": 315.0,
      "width": 13.299999999999999,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b026",
      "roundness": null,
      "seed": 322680003,
      "version": 1,
      "versionNonce": 92402262,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "讀",
      "originalText": "讀",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    }
  ],
  "appState": {
    "viewBackgroundColor": "#ffffff",
    "gridSize": null
  },
  "files": {}
}
```

| | 留在這個 repo(建議) | 另開 repo |
|---|---|---|
| 依賴 k-float | 跟 k-note 一樣複製 `float.js`;同 repo 才好守「每份 float.js 一致」,改協定時一起改、一起測 | 要跨 repo 同步 `float.js` 與輔助程式版本,容易脫節 |
| 安裝 | `install.sh` 照 `*/mods/*` 自動裝,不用改 | 要自己的安裝,還得先裝這個 repo 拿輔助程式 |
| 測試環境 | 直接用 `dev/sandbox/` | 要另抄一份 |
| 體積 | 多 three.js + three-vrm(約 1 MB 壓縮前) | 不影響這邊 |
| 公開 | 只有程式;角色素材在 App home,不受影響 | 一樣 |

會改成建議另開的情況:角色的程式要跟另一個專案(#297)共用(例如同一份「狀態 → 表情」邏輯也拿去做影片),那就該抽成兩邊都依賴的共用庫。

## 2. 視窗長怎樣

一個 k-float 桌面視窗:置頂、無邊框,Herdr 縮小也看得到。

### Mockup

![k-chan mockup](k-chan/mockup.png)

用真的 k-float 視窗畫出來截的(測試環境);原始檔 [`k-chan/mockup.html`](k-chan/mockup.html),改完重截即可。角色是占位的 SVG 圖,實作換成 VRM。terminal 名字是假的。

| 畫面 | 說明 |
|---|---|
| 上方一行 | 狀態燈 + 跟的是哪個 terminal + 喇叭(點一下靜音) |
| 氣泡 | 這句台詞(= 角色包的 `lines`) |
| 角色 | 拖 = 移動、點 = 跳到 terminal、右鍵 = 選單 |
| 下方 | 輸入框 + 送出 + `–` 收起 |
| ⑤ 收起 | 64px 小圓鈕,只露臉;紅點 = 有 terminal 卡住 |

### 原本的線框


```excalidraw
{
  "type": "excalidraw",
  "version": 2,
  "source": "k-chan-design",
  "elements": [
    {
      "id": "iK2ZWeqhFWCEPyYngFb5",
      "type": "rectangle",
      "x": 20,
      "y": 20,
      "width": 300,
      "height": 420,
      "angle": 0,
      "strokeColor": "#868e96",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b001",
      "roundness": {
        "type": 3
      },
      "seed": 1674216078,
      "version": 1,
      "versionNonce": 1858720391,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "MWXaSCrUZoL8g5ubbbPI",
      "type": "text",
      "x": 32,
      "y": 28,
      "width": 288.8,
      "height": 20.0,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b002",
      "roundness": null,
      "seed": 39534912,
      "version": 1,
      "versionNonce": 1637259728,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "桌面置頂小窗 260×340(無邊框)",
      "originalText": "桌面置頂小窗 260×340(無邊框)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "RnBUbHoWC8FJowoRoWD8",
      "type": "rectangle",
      "x": 50,
      "y": 60,
      "width": 240,
      "height": 50,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#fff9db",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b003",
      "roundness": {
        "type": 3
      },
      "seed": 1244602539,
      "version": 1,
      "versionNonce": 92297590,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "A16J7PglOU3shVv5UTG7",
          "type": "text"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "A16J7PglOU3shVv5UTG7",
      "type": "text",
      "x": 58,
      "y": 76.25,
      "width": 224,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b004",
      "roundness": null,
      "seed": 1812935770,
      "version": 1,
      "versionNonce": 815398390,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "氣泡:「herdr-essentials 卡住了」",
      "originalText": "氣泡:「herdr-essentials 卡住了」",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "RnBUbHoWC8FJowoRoWD8",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "tsL4F28GzL2cEpVZzAQl",
      "type": "rectangle",
      "x": 70,
      "y": 125,
      "width": 200,
      "height": 200,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#ebfbee",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b005",
      "roundness": {
        "type": 3
      },
      "seed": 1576784850,
      "version": 1,
      "versionNonce": 1609337232,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "fCQGgXkH1zxFUbEctT2N",
          "type": "text"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "fCQGgXkH1zxFUbEctT2N",
      "type": "text",
      "x": 78,
      "y": 190.0,
      "width": 184,
      "height": 70.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b006",
      "roundness": null,
      "seed": 1690497764,
      "version": 1,
      "versionNonce": 731644239,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "VRM 角色\n(拖 = 移動視窗\n點一下 = 跳到 terminal\n右鍵 = 選單)",
      "originalText": "VRM 角色\n(拖 = 移動視窗\n點一下 = 跳到 terminal\n右鍵 = 選單)",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "tsL4F28GzL2cEpVZzAQl",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "kGoaXmI63JozGw82KwD6",
      "type": "rectangle",
      "x": 50,
      "y": 340,
      "width": 190,
      "height": 40,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#ffffff",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b007",
      "roundness": {
        "type": 3
      },
      "seed": 1156546540,
      "version": 1,
      "versionNonce": 24520514,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "yY20948VGZiHXJnB8dE3",
          "type": "text"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "yY20948VGZiHXJnB8dE3",
      "type": "text",
      "x": 58,
      "y": 351.25,
      "width": 174,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b008",
      "roundness": null,
      "seed": 1566529389,
      "version": 1,
      "versionNonce": 858303753,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "打字給它…",
      "originalText": "打字給它…",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "kGoaXmI63JozGw82KwD6",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "8GAF0wAwaIINYNvDMbZo",
      "type": "rectangle",
      "x": 250,
      "y": 340,
      "width": 40,
      "height": 40,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#f8f9fa",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b009",
      "roundness": {
        "type": 3
      },
      "seed": 761116572,
      "version": 1,
      "versionNonce": 776461327,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "3fZJZ207qc18Ref3bCaW",
          "type": "text"
        },
        {
          "id": "bzjcU9kCTGRBI1oOZSHC",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "3fZJZ207qc18Ref3bCaW",
      "type": "text",
      "x": 258,
      "y": 351.25,
      "width": 24,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b010",
      "roundness": null,
      "seed": 1207730539,
      "version": 1,
      "versionNonce": 1071848708,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "–",
      "originalText": "–",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "8GAF0wAwaIINYNvDMbZo",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "rhZNlwsekkqH8kQrPTsD",
      "type": "rectangle",
      "x": 420,
      "y": 140,
      "width": 70,
      "height": 70,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#fff3cd",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b011",
      "roundness": {
        "type": 3
      },
      "seed": 1382987044,
      "version": 1,
      "versionNonce": 2132424031,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "EhbtyvAYmqgq5UGn9MB0",
          "type": "text"
        },
        {
          "id": "bzjcU9kCTGRBI1oOZSHC",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "EhbtyvAYmqgq5UGn9MB0",
      "type": "text",
      "x": 428,
      "y": 157.5,
      "width": 54,
      "height": 35.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b012",
      "roundness": null,
      "seed": 89413097,
      "version": 1,
      "versionNonce": 967974038,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "收起後\n小圓鈕",
      "originalText": "收起後\n小圓鈕",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "rhZNlwsekkqH8kQrPTsD",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "bzjcU9kCTGRBI1oOZSHC",
      "type": "arrow",
      "x": 290,
      "y": 360.0,
      "width": 130,
      "height": -185.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b013",
      "roundness": {
        "type": 2
      },
      "seed": 958618561,
      "version": 1,
      "versionNonce": 131856677,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          130,
          -185.0
        ]
      ],
      "startBinding": {
        "elementId": "8GAF0wAwaIINYNvDMbZo",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "rhZNlwsekkqH8kQrPTsD",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "zRKZuQOBdVti9n4dte2e",
      "type": "text",
      "x": 361.0,
      "y": 257.5,
      "width": 119.69999999999999,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b014",
      "roundness": null,
      "seed": 1333001621,
      "version": 1,
      "versionNonce": 1279384001,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "收起 / 點開還原",
      "originalText": "收起 / 點開還原",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "VkAKqiaJ42cL0n95KDk0",
      "type": "text",
      "x": 420,
      "y": 240,
      "width": 133.0,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b015",
      "roundness": null,
      "seed": 160732175,
      "version": 1,
      "versionNonce": 1623363793,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "小圓鈕一樣可拖、可點",
      "originalText": "小圓鈕一樣可拖、可點",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "mwgnKR5BLmFg8QysGFbu",
      "type": "text",
      "x": 40,
      "y": 400,
      "width": 172.9,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b016",
      "roundness": null,
      "seed": 1727971463,
      "version": 1,
      "versionNonce": 1208396418,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "位置、大小、收起狀態都記住",
      "originalText": "位置、大小、收起狀態都記住",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    }
  ],
  "appState": {
    "viewBackgroundColor": "#ffffff",
    "gridSize": null
  },
  "files": {}
}
```

| 操作 | 怎麼做 | k-float 現成的 |
|---|---|---|
| 移動 | 按住角色拖;動不到 4 像素就放開 = 點一下 | `data-float-drag-click` |
| 記住位置 | 放開後記下 x / y / 大小,下次在原地開 | `moved` / `resized` 事件(k-note 同做法) |
| 收起 | 按 `–` 縮成小圓鈕,點開還原;小圓鈕也能拖 | `float.collapse()` / `expand()` |
| 螢幕拔掉 | 視窗不在任何螢幕上 → 移到主螢幕正中間 | 輔助程式自己處理 |
| 穿透 | 選單可開「滑鼠穿過角色」(只看不點) | `clickThrough` |
| 半透明 | 平常 0.9,滑過變 1 | `opacity` / `hoverOpacity` |

第一次開:放在主螢幕右下角。**待定**:要不要能拉大小(角色會跟著縮放),還是固定大小。

## 3. 執行時怎麼串

```excalidraw
{
  "type": "excalidraw",
  "version": 2,
  "source": "k-chan-design",
  "elements": [
    {
      "id": "iK2ZWeqhFWCEPyYngFb5",
      "type": "rectangle",
      "x": 20,
      "y": 80,
      "width": 190,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#e7f5ff",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b001",
      "roundness": {
        "type": 3
      },
      "seed": 1674216078,
      "version": 1,
      "versionNonce": 1858720391,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "MWXaSCrUZoL8g5ubbbPI",
          "type": "text"
        },
        {
          "id": "8GAF0wAwaIINYNvDMbZo",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "MWXaSCrUZoL8g5ubbbPI",
      "type": "text",
      "x": 28,
      "y": 95.0,
      "width": 174,
      "height": 60.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b002",
      "roundness": null,
      "seed": 39534912,
      "version": 1,
      "versionNonce": 1637259728,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "herdr-core\n各 terminal 狀態\n+ 目前聚焦",
      "originalText": "herdr-core\n各 terminal 狀態\n+ 目前聚焦",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "iK2ZWeqhFWCEPyYngFb5",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "RnBUbHoWC8FJowoRoWD8",
      "type": "rectangle",
      "x": 290,
      "y": 80,
      "width": 200,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#fff3cd",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b003",
      "roundness": {
        "type": 3
      },
      "seed": 1244602539,
      "version": 1,
      "versionNonce": 92297590,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "A16J7PglOU3shVv5UTG7",
          "type": "text"
        },
        {
          "id": "8GAF0wAwaIINYNvDMbZo",
          "type": "arrow"
        },
        {
          "id": "rhZNlwsekkqH8kQrPTsD",
          "type": "arrow"
        },
        {
          "id": "p38MX9T4FiLJXgucAey3",
          "type": "arrow"
        },
        {
          "id": "gnPucbaY7sUMuCzuzee6",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "A16J7PglOU3shVv5UTG7",
      "type": "text",
      "x": 298,
      "y": 95.0,
      "width": 184,
      "height": 60.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b004",
      "roundness": null,
      "seed": 1812935770,
      "version": 1,
      "versionNonce": 815398390,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "k-chan mod\nmain.js\n(在 Herdr 裡)",
      "originalText": "k-chan mod\nmain.js\n(在 Herdr 裡)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "RnBUbHoWC8FJowoRoWD8",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "tsL4F28GzL2cEpVZzAQl",
      "type": "rectangle",
      "x": 570,
      "y": 80,
      "width": 190,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#e7f5ff",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b005",
      "roundness": {
        "type": 3
      },
      "seed": 1576784850,
      "version": 1,
      "versionNonce": 1609337232,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "fCQGgXkH1zxFUbEctT2N",
          "type": "text"
        },
        {
          "id": "rhZNlwsekkqH8kQrPTsD",
          "type": "arrow"
        },
        {
          "id": "bzjcU9kCTGRBI1oOZSHC",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "fCQGgXkH1zxFUbEctT2N",
      "type": "text",
      "x": 578,
      "y": 95.0,
      "width": 174,
      "height": 60.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b006",
      "roundness": null,
      "seed": 1690497764,
      "version": 1,
      "versionNonce": 731644239,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "k-float 輔助程式\nwindows/*.json\nevents/*.jsonl",
      "originalText": "k-float 輔助程式\nwindows/*.json\nevents/*.jsonl",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "tsL4F28GzL2cEpVZzAQl",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "kGoaXmI63JozGw82KwD6",
      "type": "rectangle",
      "x": 840,
      "y": 80,
      "width": 220,
      "height": 90,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#ebfbee",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b007",
      "roundness": {
        "type": 3
      },
      "seed": 1156546540,
      "version": 1,
      "versionNonce": 24520514,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "yY20948VGZiHXJnB8dE3",
          "type": "text"
        },
        {
          "id": "bzjcU9kCTGRBI1oOZSHC",
          "type": "arrow"
        },
        {
          "id": "bkm2uZKYivBnrRg1y7Jw",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "yY20948VGZiHXJnB8dE3",
      "type": "text",
      "x": 848,
      "y": 95.0,
      "width": 204,
      "height": 60.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b008",
      "roundness": null,
      "seed": 1566529389,
      "version": 1,
      "versionNonce": 858303753,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "桌面置頂小窗\nthree-vrm 畫角色\n播語音",
      "originalText": "桌面置頂小窗\nthree-vrm 畫角色\n播語音",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "kGoaXmI63JozGw82KwD6",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "8GAF0wAwaIINYNvDMbZo",
      "type": "arrow",
      "x": 210,
      "y": 125.0,
      "width": 80,
      "height": 0.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b009",
      "roundness": {
        "type": 2
      },
      "seed": 761116572,
      "version": 1,
      "versionNonce": 776461327,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          80,
          0.0
        ]
      ],
      "startBinding": {
        "elementId": "iK2ZWeqhFWCEPyYngFb5",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "3fZJZ207qc18Ref3bCaW",
      "type": "text",
      "x": 209.45,
      "y": 103.0,
      "width": 93.1,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b010",
      "roundness": null,
      "seed": 1207730539,
      "version": 1,
      "versionNonce": 1071848708,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "狀態 / 聚焦",
      "originalText": "狀態 / 聚焦",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "rhZNlwsekkqH8kQrPTsD",
      "type": "arrow",
      "x": 490,
      "y": 125.0,
      "width": 80,
      "height": 0.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b011",
      "roundness": {
        "type": 2
      },
      "seed": 1382987044,
      "version": 1,
      "versionNonce": 2132424031,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          80,
          0.0
        ]
      ],
      "startBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "tsL4F28GzL2cEpVZzAQl",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "EhbtyvAYmqgq5UGn9MB0",
      "type": "text",
      "x": 456.2,
      "y": 103.0,
      "width": 172.9,
      "height": 35.0,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b012",
      "roundness": null,
      "seed": 89413097,
      "version": 1,
      "versionNonce": 967974038,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "float.update\n{state, line}",
      "originalText": "float.update\n{state, line}",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "bzjcU9kCTGRBI1oOZSHC",
      "type": "arrow",
      "x": 760,
      "y": 125.0,
      "width": 80,
      "height": 0.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b013",
      "roundness": {
        "type": 2
      },
      "seed": 958618561,
      "version": 1,
      "versionNonce": 131856677,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          80,
          0.0
        ]
      ],
      "startBinding": {
        "elementId": "tsL4F28GzL2cEpVZzAQl",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "kGoaXmI63JozGw82KwD6",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "zRKZuQOBdVti9n4dte2e",
      "type": "text",
      "x": 766.1,
      "y": 103.0,
      "width": 79.8,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b014",
      "roundness": null,
      "seed": 1333001621,
      "version": 1,
      "versionNonce": 1279384001,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "onData",
      "originalText": "onData",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "VkAKqiaJ42cL0n95KDk0",
      "type": "rectangle",
      "x": 570,
      "y": 260,
      "width": 190,
      "height": 80,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#f8f9fa",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b015",
      "roundness": {
        "type": 3
      },
      "seed": 160732175,
      "version": 1,
      "versionNonce": 1623363793,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "mwgnKR5BLmFg8QysGFbu",
          "type": "text"
        },
        {
          "id": "bkm2uZKYivBnrRg1y7Jw",
          "type": "arrow"
        },
        {
          "id": "p38MX9T4FiLJXgucAey3",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "mwgnKR5BLmFg8QysGFbu",
      "type": "text",
      "x": 578,
      "y": 280.0,
      "width": 174,
      "height": 40.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b016",
      "roundness": null,
      "seed": 1727971463,
      "version": 1,
      "versionNonce": 1208396418,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "events\n點 · 打字 · 拖",
      "originalText": "events\n點 · 打字 · 拖",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "VkAKqiaJ42cL0n95KDk0",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "bkm2uZKYivBnrRg1y7Jw",
      "type": "arrow",
      "x": 950.0,
      "y": 170,
      "width": -190.0,
      "height": 130.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b017",
      "roundness": {
        "type": 2
      },
      "seed": 2080906168,
      "version": 1,
      "versionNonce": 1007773002,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -190.0,
          130.0
        ]
      ],
      "startBinding": {
        "elementId": "kGoaXmI63JozGw82KwD6",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "VkAKqiaJ42cL0n95KDk0",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "eUcfikk6InrWvMG1qxvv",
      "type": "text",
      "x": 861.0,
      "y": 225.0,
      "width": 133.0,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b018",
      "roundness": null,
      "seed": 489252233,
      "version": 1,
      "versionNonce": 1250760153,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "float.send",
      "originalText": "float.send",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "p38MX9T4FiLJXgucAey3",
      "type": "arrow",
      "x": 570,
      "y": 300.0,
      "width": -180.0,
      "height": -130.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b019",
      "roundness": {
        "type": 2
      },
      "seed": 632770587,
      "version": 1,
      "versionNonce": 536945009,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -180.0,
          -130.0
        ]
      ],
      "startBinding": {
        "elementId": "VkAKqiaJ42cL0n95KDk0",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "vhNLY7yeKJoKf8rx5sKI",
      "type": "text",
      "x": 486.0,
      "y": 225.0,
      "width": 159.6,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b020",
      "roundness": null,
      "seed": 490983936,
      "version": 1,
      "versionNonce": 1966103992,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "float.listen",
      "originalText": "float.listen",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "5rgYc0saNQafAh04Ycmp",
      "type": "rectangle",
      "x": 20,
      "y": 260,
      "width": 190,
      "height": 80,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#e7f5ff",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b021",
      "roundness": {
        "type": 3
      },
      "seed": 1808239606,
      "version": 1,
      "versionNonce": 695869912,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "hCkRpkV2gB69yZI60sJq",
          "type": "text"
        },
        {
          "id": "gnPucbaY7sUMuCzuzee6",
          "type": "arrow"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "hCkRpkV2gB69yZI60sJq",
      "type": "text",
      "x": 28,
      "y": 280.0,
      "width": 174,
      "height": 40.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b022",
      "roundness": null,
      "seed": 2048742765,
      "version": 1,
      "versionNonce": 1350594306,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "那個 terminal\n(跳過去 / 送字)",
      "originalText": "那個 terminal\n(跳過去 / 送字)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "5rgYc0saNQafAh04Ycmp",
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "gnPucbaY7sUMuCzuzee6",
      "type": "arrow",
      "x": 390.0,
      "y": 170,
      "width": -180.0,
      "height": 130.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b023",
      "roundness": {
        "type": 2
      },
      "seed": 1363005863,
      "version": 1,
      "versionNonce": 1957895164,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "points": [
        [
          0,
          0
        ],
        [
          -180.0,
          130.0
        ]
      ],
      "startBinding": {
        "elementId": "RnBUbHoWC8FJowoRoWD8",
        "focus": 0,
        "gap": 4
      },
      "endBinding": {
        "elementId": "5rgYc0saNQafAh04Ycmp",
        "focus": 0,
        "gap": 4
      },
      "startArrowhead": null,
      "endArrowhead": "arrow",
      "lastCommittedPoint": null
    },
    {
      "id": "hqnYNX5I3SEQwqlIntmp",
      "type": "text",
      "x": 306.0,
      "y": 225.0,
      "width": 26.599999999999998,
      "height": 17.5,
      "angle": 0,
      "strokeColor": "#495057",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b024",
      "roundness": null,
      "seed": 1548179324,
      "version": 1,
      "versionNonce": 349476175,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "hc",
      "originalText": "hc",
      "fontSize": 14,
      "fontFamily": 2,
      "textAlign": "left",
      "verticalAlign": "top",
      "containerId": null,
      "autoResize": true,
      "lineHeight": 1.25
    },
    {
      "id": "0rfWCfPKPv8oy9tculuY",
      "type": "rectangle",
      "x": 840,
      "y": 260,
      "width": 220,
      "height": 80,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "#f8f9fa",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "dashed",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b025",
      "roundness": {
        "type": 3
      },
      "seed": 1300556177,
      "version": 1,
      "versionNonce": 1055909685,
      "isDeleted": false,
      "boundElements": [
        {
          "id": "vgINLZMfpobZpzerJ3eU",
          "type": "text"
        }
      ],
      "updated": 1796000000000,
      "link": null,
      "locked": false
    },
    {
      "id": "vgINLZMfpobZpzerJ3eU",
      "type": "text",
      "x": 848,
      "y": 280.0,
      "width": 204,
      "height": 40.0,
      "angle": 0,
      "strokeColor": "#1e1e1e",
      "backgroundColor": "transparent",
      "fillStyle": "solid",
      "strokeWidth": 2,
      "strokeStyle": "solid",
      "roughness": 1,
      "opacity": 100,
      "groupIds": [],
      "frameId": null,
      "index": "b026",
      "roundness": null,
      "seed": 322680003,
      "version": 1,
      "versionNonce": 92402262,
      "isDeleted": false,
      "boundElements": [],
      "updated": 1796000000000,
      "link": null,
      "locked": false,
      "text": "之後:麥克風 / TTS\n(webview 外面的程式)",
      "originalText": "之後:麥克風 / TTS\n(webview 外面的程式)",
      "fontSize": 16,
      "fontFamily": 2,
      "textAlign": "center",
      "verticalAlign": "middle",
      "containerId": "0rfWCfPKPv8oy9tculuY",
      "autoResize": true,
      "lineHeight": 1.25
    }
  ],
  "appState": {
    "viewBackgroundColor": "#ffffff",
    "gridSize": null
  },
  "files": {}
}
```

- mod 只送「現在是什麼狀態、要說哪句」;怎麼擺表情、怎麼動,在頁面裡做(頁面有 `setTimeout` / `requestAnimationFrame`,mod 沒有)
- 點角色、打字都從頁面 `float.send` 回 mod,mod 再用 `hc` 跳到 terminal 或送字
- 之後的麥克風 / TTS:webview 做不到,由 mod `exec` 外面的程式,產生的音檔再給頁面播

## 4. 互動清單

| # | 互動 | 觸發 | 角色反應 | 第一版 |
|---|---|---|---|---|
| 1 | 狀態變化 | 聚焦的 terminal 變 idle / working / blocked / done | 換表情 + 姿勢,播該狀態的語音 | ✅ |
| 2 | 換聚焦 | 切到別的 terminal | 轉向你、氣泡顯示 terminal 名 | ✅ |
| 3 | 卡住太久 | blocked 超過 N 分鐘 | 再提醒一次 | ✅ |
| 4 | 完成 | working → done | 開心的動作 | ✅ |
| 5 | 點角色 | 左鍵 | 跳到那個 terminal | ✅ |
| 6 | 打字 | 角色旁的輸入框 | 送進那個 terminal(**原文送,還是角色先回一句?待定**) | ✅ |
| 7 | 眼神 | 滑鼠在視窗上 | 眼睛跟著游標 | ✅ |
| 8 | 拖曳 / 收起 | 拖、按收起 | 移位置(記住)、縮成小鈕 | ✅ k-float 內建 |
| 9 | 選單 | 右鍵 | 靜音、只有 blocked 出聲、換角色 | ✅ |
| 10 | 對角色講話 | 麥克風 | 轉文字送進 terminal | ⏳ 另做 |
| 11 | 唸出回覆 | agent 回完話 | 角色用自己的聲音唸 | ⏳ 要 TTS,花錢先列計畫 |
| 12 | 對嘴 | 播語音時 | 口型跟著聲音 | ⏳ |
| 13 | 多角色分工 | 不同 terminal | 依規則換角色 | ⏳ 等 #297 定幾位 |

## 5. 角色包格式(schema v1)

```
<App home>/data/k-chan/
  config.json                 # 使用者設定
  characters/<角色 id>/        # 一位角色一個資料夾 = #297 交的東西
    character.json
    model.vrm
    voice/*.ogg|wav
```

### `character.json`

```jsonc
{
  "schema": "k-chan/character@1",
  "id": "my-char",              // = 資料夾名,英數與 -
  "name": "（顯示名）",
  "role": "devlog",                 // 管哪一類,給互動 13
  "persona": {                      // 第一版只顯示;之後給回話 / TTS
    "personality": "…",
    "speech": "…(口頭禪、語氣)"
  },
  "model": { "file": "model.vrm", "camera": { "framing": "bust" } },  // bust / full
  "states": {                       // 4 個都要有
    "idle":    { "expression": { "relaxed": 0.6 }, "pose": "idle",  "voice": ["voice/idle-1.ogg"],    "lines": ["…"] },
    "working": { "expression": { "neutral": 1 },   "pose": "think", "voice": ["voice/working-1.ogg"], "lines": ["…"] },
    "blocked": { "expression": { "sad": 0.7 },     "pose": "wave",  "voice": ["voice/blocked-1.ogg"], "lines": ["…"] },
    "done":    { "expression": { "happy": 1 },     "pose": "cheer", "voice": ["voice/done-1.ogg"],    "lines": ["…"] }
  },
  "events": {                       // 選填
    "focus":  { "expression": { "surprised": 0.4 } },
    "click":  { "expression": { "happy": 0.5 } },
    "remind": { "pose": "wave", "voice": ["voice/remind-1.ogg"] }
  },
  "license": { "author": "…", "model": "…", "voice": "…" }   // 必填
}
```

- `expression`:VRM 1.0 內建表情名(happy / angry / sad / relaxed / surprised / neutral),0–1,可混
- `pose`:mod 內建姿勢名(idle / think / wave / cheer / bow),程式擺骨架,素材不必附動作檔;之後可加 `{ "file": "xx.vrma" }`
- `voice` 多個隨機挑;`lines` 是字幕
- 模型:VRM 1.0,有上面 6 個表情 + 眨眼 + 口型 aa / ih / ou / ee / oh

### `config.json`

```jsonc
{
  "character": "my-char",
  "voice": { "volume": 0.8, "when": "all" },   // all / blocked-only / mute
  "remindAfterMin": 5,
  "window": { "width": 260, "height": 340 }
}
```

## 6. 待決定

1. ~~放這個 repo 還是另開~~ → 留在這裡,開 `k-chan/`(Kirin 2026-11-30)
2. 打字(互動 6)原文送,還是角色先回一句
3. 占位模型從哪來:模型不進 repo、你用 VRoid 做一個;或找授權明確可再散布的樣本
4. mod 名字(暫名 `k-chan`)
5. 視窗能不能拉大小(第 2 節)

## 7. 狀態機(像 Unity Animator)— 草稿,待 Kirin 看

Kirin 2026-11-30:「add status mapping like unity animator, can add custom status, so do we create skills tell agent can use this status」

### 三層

```mermaid
flowchart LR
  H["herdr 狀態<br/>idle / working / blocked / done"] -->|map| S["角色狀態<br/>(角色包自己定,可自訂)"]
  A["agent 自己喊<br/>k-chan state testing"] -->|蓋過 herdr 狀態| S
  S -->|transitions| P["播:表情 + 姿勢 + 台詞 + 語音"]
```

1. **herdr 狀態**:core 給的 4 種,固定。
2. **角色狀態**:角色包裡的 `states`,名字隨便取(內建 4 個 + 自訂,例如 `testing`、`thinking`、`error`、`celebrate`)。`map` 決定 herdr 狀態對到哪個角色狀態,沒寫就同名。
3. **transitions**:從 A 到 B 時先播一段「過場」再停在 B,像 Animator 的轉場 + Exit Time。`from` 可寫 `*`(Any State)。

### 例子

```mermaid
stateDiagram-v2
  idle --> working
  working --> testing: agent 喊 testing
  testing --> working: 10 分鐘沒更新 / herdr 狀態變了
  working --> cheer: 轉場
  cheer --> done: 播完 3 秒
  testing --> cheer: 轉場
  working --> blocked
  blocked --> working
```

### `character.json` 多出來的欄位(schema v2)

```jsonc
{
  "map": { "idle": "idle", "working": "working", "blocked": "blocked", "done": "done" },
  "states": {
    "idle":    { "expression": { "relaxed": 0.6 }, "pose": "idle" },
    "testing": { "expression": { "neutral": 1 }, "pose": "think", "lines": ["{name} 在跑測試…"],
                 "popup": false, "describe": "正在跑測試" },        // describe 給 agent 看,知道什麼時候用
    "cheer":   { "expression": { "happy": 1 }, "pose": "cheer", "voice": ["voice/yay.ogg"], "popup": true },
    "done":    { "expression": { "happy": 0.6 }, "pose": "wave", "lines": ["{name} 做完了~"], "popup": true }
  },
  "transitions": [
    { "from": "*", "to": "done", "via": "cheer", "exitAfter": 3 }
  ]
}
```

- `popup`:進這個狀態時要不要跳出視窗(第一版只有 done 會跳;之後每個狀態自己決定)
- `describe`:一句話說這個狀態是什麼,`k-chan states` 列給 agent 看
- 自訂狀態沒有 `lines` 就沿用預設;角色包沒有這個狀態 → 退回 herdr 狀態

### agent 怎麼用:指令 + skill

```
k-chan state testing                 # 我現在在跑測試(自動抓自己是哪個 terminal:HC_TERMINAL_ID)
k-chan state error --line "建置壞了"  # 換一句自己的台詞
k-chan state --clear                 # 回到跟著 herdr 狀態
k-chan states                        # 列出這個角色有哪些狀態 + describe
```

- 自訂狀態會被蓋掉的時機:herdr 狀態變了、或 10 分鐘沒更新(避免 agent 忘了清,一直卡在 testing)
- **skill**:做一個 Claude Code plugin `k-chan`(跟 k-chat 一樣放 `k-chan/tools/k-chan/`,從這個 repo 的 marketplace 裝),內容:有哪些狀態(叫 agent 先跑 `k-chan states`)、什麼時候喊(開始跑測試、等使用者、壞掉)、不要喊太頻繁
- 其他 agent(Codex、Gemini)沒有 skill → 在 AGENTS.md 放同一段說明

### 2D 動畫格式(已定,Kirin 2026-11-30)

- **WebP 逐格圖**(一張圖排滿每格,`anim: { file, frames, frameWidth, frameHeight, fps, loop }`);只給檔名 = 會自己動的 WebP
- 不用 mp4:back 的 GStreamer 沒有 H.264 解碼器(webview 播不了),也不能透明;WebM VP9 播得了但這台解不了透明
- 角色包可以用 VRM 或 2D 動畫二選一;先做 2D

### 已實作(2026-11-30)

`map` / 自訂 `states` / `transitions` / `popup` / `anim`、`watch.mjs states|state`、Claude Code plugin `k-chan`(skill)。測試 `tests/k-chan.test.js`;測試環境驗過:自訂狀態跳出、同窗換動畫、done 前播過場。

### 待決定(第 7 節)

1. ~~自訂狀態只能用定義過的,還是任何名字~~ → **只能喊角色包有定義的**(Kirin 2026-11-30);`k-chan state` 遇到沒定義的名字就回錯並列出可用的
2. 現在只有 done 會跳出來;要不要改成角色**一直在桌面**、跟著聚焦的 terminal 換狀態(第 4 節互動 1、2)?
3. 一隻角色共用時,很多 agent 同時喊,顯示誰的?(建議:最近喊的 + 「還有 N 個」)

## 8. 每個 Space 自己開、自己設(Kirin 2026-12-01,已實作)

> 現在預設是把 chan 關閉,要在每個 SPACE right click menu 把它打開,so 是 by 每個 space to config。menu:Chan — enable / disable、chan config。config 設定有:background color / 透明度;status:動作 and 聲音(可新增)。config 在角色上也可以按右鍵叫出。

```mermaid
flowchart LR
  M["k-spaces Space 右鍵<br/>Enable / Disable Chan<br/>Chan config…"] -->|"exec node watch.mjs --home … enable / config"| W["watch.mjs(背景)"]
  C["角色右鍵"] -->|float.send config| W
  W -->|"config.json spaces.&lt;id&gt;"| F[("App home<br/>data/k-chan")]
  W -->|k-chan-config 視窗| P["config.html<br/>背景 / 透明度 / 狀態"]
  P -->|"save / file / preview"| W
```

- 預設關:只看「資料夾在已開啟 Space 資料夾底下」的 terminal(最深的那個 Space;沒有資料夾就比 `where` 的 Space 名)
- 設定存 `config.json` 的 `spaces.<space id>`:`enabled`、`background`、`bgOpacity`(背景)、`charOpacity`(主角)、`fadeBehind`(被蓋住時整窗淡化,預設關)、`states`(疊在角色包上面,一個欄位一個欄位蓋);上傳的檔放 `data/k-chan/spaces/<id>/`
- ~~遠端機器的 Space 不給選項(監看程式只在本機跑)~~ 2026-12-02 改:遠端的 Space 也能開,本機監看程式透過 hc 看得到 `back/tN`,角色跳在你看的那台
- 2026-12-02:透明度拆成背景 / 主角(k-float `transparent`;Linux WebKitGTK 會疊色,退回整窗);設定可由該 Space 的 agent 改(`watch.mjs get / set / set-state`,設定視窗的輸入框用 `hc send` 交給它,別台的 agent 用 `hc exec --on`)
- Herdr 選單沒有子選單,所以是兩個項目:「Enable / Disable Chan」「Chan config…」

## 9. 多個角色、會動、會說話(Kirin 2026-12-03)

### 一個 Space 一個視窗(已實作)

- 視窗名 `k-chan-w-<space id>`,每個 Space 自己的位置(`data/k-chan/places/`);沒有位置的往已開視窗的左邊排
- 同時最多 `window.max`(預設 3)個,新的跳出來時關掉最早跳出的
- 「還有 N 個也做完了」只算同一個 Space 的

### 之後要做(建議,還沒做)

| 項目 | 建議做法 | 要動的地方 |
|---|---|---|
| 通知狀態 + 移動(**已實作 2026-12-03**:k-float 0.4 `glideMs` / `arrived` / `screens.json`)| 狀態加 `notify`(預設 done、blocked):跳出時從原位走到通知位置(畫面上方中間 / 滑鼠旁),停幾秒轉 idle 再走回原位。新增內建狀態 `move`(走路;往左用往右的鏡像) | k-float 要能「在 N 毫秒內移到 x,y」;watcher 管路線與時間 |
| 拖曳動畫(**已實作 2026-12-03**:k-float `float.onDrag`)| 一個 `drag` 狀態(被拎起來晃),往左 / 右靠鏡像;角色包要細分再給 `drag-left` 等 | 頁面:按下就換 drag,放開換回 |
| 注視滑鼠(**已實作 2026-12-03**:k-float spec `pointer` / `float.onPointer`)| 不強制四方向:沒給圖就整隻往滑鼠方向微傾 / 位移幾 px;角色包有 `look-left/right/up/down` 就用(只給右就鏡像出左) | k-float 要把桌面上的滑鼠位置送進頁面(webview 只知道視窗內的) |
| 真的語音(**已實作 2026-12-03**:`voice.tts.command` 可接任何 TTS 程式;`state --voice` agent 自帶音檔;引擎還沒選)| watcher 統一做 TTS(任何 agent 都有聲音),引擎可換;agent 也能自己附音檔(`state … --voice`) | 先查 apihub / agy 有沒有 TTS;備案 edge-tts(免費、繁中好聽、非官方)或 Piper(本機、免費、中文普通) |
| 放大鏡(**已實作 2026-12-03**:獨立 mod `k-lens`,見 `k-lens/RECIPE.md`;角色上的 🔍 把路徑放進輸入框)(新 mod) | 獨立 mod:截全螢幕 → 全螢幕蓋一層讓你框選、用滑鼠畫記號 → 存圖交給 k-attach 貼給 agent;有 k-chan 時角色旁多一顆 🔍 | k-float 加截圖與全螢幕覆蓋視窗;建議開新卡 |
