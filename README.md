# 西湖漫游

使用 Next.js、React 和 Three.js 构建的三维湖区。可以沿堤岸行走、驾驶小船或用地图切换观景点。可游览湖区东西约 2.8 公里、南北约 3.2 公里。岸线参照[西湖的尺度与地理格局](https://www.eco.gov.cn/news_info/40315.html)手工绘制，湖外山脊使用 Copernicus 数字地表模型。下文中的路线长度均按场景中心线计算。

## 本地运行

项目使用 pnpm。浏览器需要支持 WebGL 2，建议开启硬件加速。

```sh
pnpm install
pnpm dev
```

打开终端显示的本地地址。用 `pnpm test` 运行移动、路线和性能策略的回归测试。用 `pnpm lint`、`pnpm exec tsc --noEmit` 和 `pnpm build` 检查依赖边界、类型和生产构建。

## 游览

起点在苏堤南段的柳树下，面朝东南。往南走过石桥和荷塘，往北经过柳荫小园，从苏堤石碑两侧绕行。苏堤六座桥连成约 2.76 公里的步行线，两端连接约 10.6 公里的环湖步道。北端可往东穿过孤山，沿白堤走到断桥。

地图提供 18 个观景点。想看石塔，可直达「三潭印月」，沿栈桥回到小瀛洲环岛路，或点「泛舟」从船上换个角度观看。行走范围限于步道、栈桥和部分亭园，建筑以外观游览为主。

从「曲院风荷」按住 W 过拱桥到听荷轩。向左穿过侧门能走到题有「曲院風荷」的石刻，向右沿曲桥转入荷香长廊，在出廊后的第一个岔口右转即可绕回起点。也可用 `?place=荷香长廊&time=烟雨` 从廊下观荷。点「泛舟」从荷塘东南侧的开阔水面回望长廊和水榭。

曲院风荷参考[杭州网的园林介绍](https://z.hangzhou.com.cn/011xhsy/content/2011-06/21/content_3772927.htm)和[夏日雾中赏荷的报道](https://hznews.hangzhou.com.cn/chengshi/content/2026-07/14/content_9254742.htm)。听荷轩和荷香长廊是场景内的创作名称，桥、岛和院落按游览需要设计。场景在清晨、黄昏与烟雨时表现贴水薄雾。

从「平湖秋月」按住 W 穿过月洞门，直走过桥到御书楼，也能从两侧绕荷池走。面向御书楼时，左侧曲桥经过御碑亭，右侧通往敞亭。绕到楼南侧或在地图选择「临湖赏月」可直接面向外湖。

从「宝石流霞」按住 W 沿山脊向保俶塔走，前行约 63 米抵达石台。左转朝湖面，沿 22 段共 352 级石阶下山，可回到北岸环湖步道。也可以反向登山。山上点击「泛舟」会转到山脚水域。可用 `?place=宝石流霞&time=黄昏` 直接进入。

保俶塔参考[杭州网的建筑资料](https://hznews.hangzhou.com.cn/wghz/content/2024-04/25/content_8720355.htm)和[塔刹资料](https://z.hangzhou.com.cn/2018/whycdcbycc/content/content_7207518.htm)，采用八面七层的收分砖塔，模型总高 45.3 米。局部装饰按外观估算，北面题记仅取标题与日期。步道走向、石阶数量、塔前铺地与山顶观景台按本场景设计。

右上角菜单提供清晨、晴昼、黄昏、月夜和烟雨。也可以在网址后加 `?place=平湖秋月&time=月夜` 或 `?place=苏堤春晓&time=烟雨`。在烟雨里走过月洞门，可以看到石板上的倒影随视点改变。到「曲院风荷」俯看湖面，可以观察细雨落水的涟漪。点喇叭图标开启环境音。

水院布局参考[杭州网的平湖秋月申遗资料](https://z.hangzhou.com.cn/011xhsy/content/2011-06/21/content_3773065.htm)，御碑亭参考[杭州网的景点照片](https://z.hangzhou.com.cn/2021/syjy/content/content_8344501.html)。建筑尺度、曲桥转折、树木和灯光按游览视角调整。西侧敞亭复用场景中的重檐亭模型。题字用设备字体绘制，御书楼内部暂未开放。

泛舟从附近可航行的水面起步。除曲院风荷和山路的固定出发点外，船头尽量朝向当前视线方向。船不能穿过陆地、堤桥和石塔。点「上岸」会直接到达附近的步道或登岸点。

| 操作 | 桌面浏览器 |
| --- | --- |
| 泛舟、就近上岸 | B 或右上角按钮 |
| 移动、加速 | WASD 或方向键，按住 Shift 加速 |
| 环视、缩放 | 按住鼠标拖动，或用 Q、E 左右转向。滚轮缩放 |
| 地图、回到起点 | M 打开地图选择观景点，R 回到起点 |
| 隐藏或显示界面 | H，按 Esc 也能恢复界面 |

手机上用左下角摇杆移动，滑动画面转向。点当前位置可打开地图。右上角可切换光照、开启环境音和进入全屏。

## Blender 建模

三潭印月石塔、茶楼、月洞门、御书楼和御碑亭分别导出成 GLB，放在 `public/lake/`。游览时按距离加载，每个成功载入的模型在同一场景中复用。浏览器运行无需安装 Blender。修改模型后可从项目根目录用 Blender 重新导出，开发时使用了 Blender 5.2.2。

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/santan.py
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/teahouse.py
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/teahouse.py -- --library
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/moon_gate.py
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/imperial.py
```

石塔以水线为原点，五个开孔保留了内部几何。茶楼以地面为原点，导入后正面朝 +Z。脚本会覆盖对应的 GLB，其他场景构件由 Three.js 生成。

## 地形数据

西湖周围的山体取自 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N30 E120 图幅。使用 353 × 353 个采样点，间距 32 米，覆盖约 11.26 公里见方。每个采样点用一字节存储湖面以上高度的平方根乘以 12。浏览器读取 `public/lake/terrain.bin`，不访问外部地图服务。数据署名和原始来源见[地形说明](public/lake/terrain.txt)。

源数据包含建筑物与植被的高度。处理时以该图幅的湖面为基准，抑制城区孤立高点，将南侧山脊配准到现有雷峰塔位置。加载时在岸边、塔基和登山路旁局部调整高度，以便与现有步道连接。此模型用于游览演示，不能用于实地导航。高程文件缺失时使用简化山形，仍可登山。

需要重新生成时，在项目根目录运行以下命令，需 Python 3 和 NumPy。输入是云优化 GeoTIFF 中覆盖西湖的单个压缩数据块。脚本校验输入摘要，源文件更新后需要重新核对偏移量、编码和网格。

```sh
curl -fsSL -r 33455075-36606017 -o /tmp/lake-height-block.bin 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N30_00_E120_00_DEM/Copernicus_DSM_COG_10_N30_00_E120_00_DEM.tif'
python3 scripts/terrain.py /tmp/lake-height-block.bin
```

## 渲染与性能

云层、林带、远山、石材、荷叶、山坡林冠和樟树枝叶使用 `public/lake/` 下的七张 WebP 纹理。[材质生成记录](scripts/materials.md)包含其中四张材质的提示词和文件链接。远山和林带分布在不同距离的地形上，随视角产生视差。近处的树、桥、船、荷花和远处的塔都有独立的三维几何体。

清晨、晴昼和黄昏的天空与远山随太阳方向调整颜色。月夜使用固定月位，三潭石塔内部、雷峰塔、建筑窗格和船灯会点亮。灯笼的局部照明在模型加载时计算，水中倒影与主画面共享时段。环境音按昼夜切换鸟鸣和虫鸣。

摇橹船共用船工的几何、纹理和五组姿势，按每艘船的橹角插值，手掌、肘部和肩背跟随橹柄。玩家驾驶的小船不加船工。

湖面用多组移动的波纹扰动平面反射，跟随起点附近的摇橹船或玩家小船生成尾波，使用阴影贴图计算树荫和荷叶对水面光照的影响。

烟雨模式使用随视点移动的局部雨区，几何体遮挡雨丝。湖面和浅积水上的涟漪由世界坐标独立计算，不追踪每一滴雨。步行时使用低分辨率的第二个反射面模拟湿石板和木栈道，桥面等有明显高差的位置会减弱倒影。泛舟时关闭路面反射。环境音在烟雨模式下淡入雨声并暂停鸟鸣。

行走和转动视角时按屏幕刷新节奏绘制。原地看景时目标为每秒 30 帧，水波、柳枝和船仍会运动。打开地图或操作指南、切换到后台时暂停绘制。

设备持续掉帧时，`engine/performance/resolution.ts` 会将三维画面的宽高依次调至原来的 85% 和 72%，流畅后逐档恢复。文字和控件保持原有清晰度。岸边植被按距离和缩放级别调整细节，水面在视角变化较小时复用最近的倒影。

复测时使用 `pnpm build` 和 `pnpm start`，固定视口大小和设备像素比。按 R 返回起点，分别测量静止、按住 Shift + W 行走、按住 Q 转向和打开地图四种状态。比较实际 WebGL 绘制帧和三角形数，单看浏览器动画回调次数会高估静止时的帧率。

## 代码结构

[页面入口](app/page.tsx) 按需加载 [西湖场景](scenes/west-lake/index.ts)。场景把景区数据交给通用引擎和模型。引擎、模型和共享工具不直接引用页面或景区，`pnpm lint` 会检查这些依赖。

| 要修改的内容 | 从这里开始 |
| --- | --- |
| 地图、工具栏、弹窗、触屏摇杆 | [components](components/) |
| 渲染循环、暂停、窗口尺寸、资源释放 | [engine/core/runtime.ts](engine/core/runtime.ts) |
| 键鼠与触控、移动惯性、第一人称视角 | [controls](engine/controls/)、[physics](engine/physics/)、[camera](engine/camera/) |
| 天空、湖面、雨、环境音、自适应分辨率 | [environment](engine/environment/)、[audio](engine/audio/)、[performance](engine/performance/) |
| 亭塔、桥、船、船工、植物、材质 | [models](models/) |
| 可重复的随机序列和实例合批 | [shared](shared/) |
| 西湖场景装配、地标按需加载 | [world.ts](scenes/west-lake/world.ts)、[districts.ts](scenes/west-lake/districts.ts) |
| 岸线、景点、遮雨范围、步行和泛舟边界 | [config](scenes/west-lake/config/)、[walk.ts](scenes/west-lake/walk.ts) |
| 苏堤、曲院风荷、平湖秋月、宝石山 | [sudi](scenes/west-lake/sudi/)、[quyuan](scenes/west-lake/quyuan/)、[pinghu](scenes/west-lake/pinghu/)、[baoshi](scenes/west-lake/baoshi/) |
| 地形、林带、城市轮廓、环湖步道 | [terrain](scenes/west-lake/terrain/)、[avenues](scenes/west-lake/avenues/) |

### 新增或移动观景点

1. 在 [waypoints.ts](scenes/west-lake/config/waypoints.ts) 中用稳定的键定义名称、简介、位置和初始视角。对象的声明顺序决定菜单顺序。原有 `?place=` 链接按中文名解析。
2. 需要独立地图标注时，在同一文件的 `mapLabels` 中加入该键和标签偏移。附近的多个视点可以共用一个地图标注。需要精确判断室内区域时，核对 `region` 和景点的通行边界。
3. 场景按米计量，水面高度为 0，+X 向东，+Z 向南。让模型和通行判断复用同一套坐标与高度。曲院风荷的局部坐标见 [layout.ts](scenes/west-lake/quyuan/layout.ts)，出入口和船只避让范围也在这里。
4. 更新 [路线测试](tests/navigation.test.ts)，运行 `pnpm test`。在浏览器里检查地图跳转、实际步行、乘船和上岸，再检查烟雨和月夜下的照明与倒影。

纹理、GLB 和高程文件保留在 [public/lake](public/lake/)，便于现有资源网址和建模脚本继续使用。更换纹理时，保留 `trees.webp` 和 `foothills.webp` 的白色天空遮罩。`clouds.webp` 的红色通道用于估算云层厚度。
