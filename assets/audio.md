# TheChopper 实录音效

游戏使用以下六段在 Freesound 上按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布的现场录音。感谢录音者。观众声用于表现比赛气氛，来源与巴黎决赛无关。

| 用途 | 作者与原始录音 | 选段起点（秒，约） |
| --- | --- | --- |
| 厚胶拍，拉球、削球与轻触 | el_boss [Ping Pong - Padded Paddle (thick)](https://freesound.org/people/el_boss/sounds/628635/) | soft 0.24、0.66、3.10，brush 2.26、4.40、3.52 |
| 薄胶拍，快撕、爆挑、扣杀 | el_boss [Ping Pong - Hard Paddle (Thin)](https://freesound.org/people/el_boss/sounds/628636/) | hard 1.74、0.95、1.36，snap 2.18、2.84、3.51 |
| 球台弹跳 | el_boss [Ping Pong - Ball on Table](https://freesound.org/people/el_boss/sounds/628637/) | table 0.39、1.05、1.87、2.54 |
| 短掌声 | Zeraora [Audience Clapping](https://freesound.org/people/Zeraora/sounds/429422/) | clap 3.86，长 1.11 秒 |
| 精彩回合 | ShangusBurger [Loud Applause, Cheering, Whistling](https://freesound.org/people/ShangusBurger/sounds/764041/) | cheer 1.20，长 1.75 秒 |
| 赛点与长回合 | AlaskaRobotics [cheering and clapping crowd 1](https://freesound.org/people/AlaskaRobotics/sounds/221568/) | roar 0.88，长 2.72 秒 |

## 处理与播放

从高质量预览中提取单声道片段。击球与落台按瞬态对齐，各取约 145 毫秒，去掉低频杂声后归一化，尾部渐隐。观众声做低频清理、柔和限幅和首尾渐变。每组动作会轮换不同的实录。手法、胶皮、厚度、球速和旋转会进一步改变音色与响度。触网、抛球和倒板借用以上录音，分别做阻尼、变调或双击处理。界面按键与普通得分提示使用 Web Audio 合成。

`recordings.js` 保存 Base64 编码的小端有符号 16 位单声道 PCM。击球与台面片段为 32 kHz，观众片段为 22.05 kHz。游戏第一次用到片段时直接还原 PCM，后续复用音频缓冲区。浏览器与离线单文件都不需要访问音频网站或申请麦克风权限。
