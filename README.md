# 景录 · 三维山水漫游

使用 Next.js、React 和 Three.js 构建的多景区可步行、泛舟三维山水图录，支持通过 `vinext` 部署到 Cloudflare Workers，并将大体积三维资产托管在 Cloudflare R2（存储桶 `scenery-assets`）。首页 `/` 为多场景画廊入口，收录杭州西湖（`/west-lake`）、宁波东钱湖（`/dongqian`）与北京颐和园（`/summer-palace`），未来可在 [destinations.ts](components/tours/destinations.ts) 中直接扩展新景区。场景内支持左上方景区下拉切换与返回图录、平滑阻尼视角、键鼠与触控摇杆、五种时段天气一键直切、环境音以及可缩放拖拽的侧滑导览地图。

## 本地运行

项目使用 pnpm。浏览器需要支持 WebGL 2，建议开启硬件加速。

```sh
pnpm install
pnpm dev
```

打开终端显示的本地地址。用 `pnpm test` 运行移动、路线和性能策略的回归测试。用 `pnpm lint`、`pnpm exec tsc --noEmit` 和 `pnpm build` 检查依赖边界、类型和生产构建。

### Cloudflare Workers 与 R2 资产同步

项目已接入 `vinext`（[vite.config.ts](vite.config.ts)、[cloudflare.config.ts](cloudflare.config.ts)），在 Worker 中直接绑定 R2 存储桶 `scenery-assets`（绑定名 `ASSETS_BUCKET`），通过 [app/r2/[...key]/route.ts](app/r2/[...key]/route.ts) 分发 `/r2/*` 资产，并在缺失时自动回退到静态 `env.ASSETS`。

大体积二进制文件（如颐和园 `terrain.bin` 与 `models/*.glb`）不提交至 Git，通过以下脚本生成并同步到 R2：

```sh
# 生成颐和园地形/矢量与 GLB 建筑模型
node scripts/summer-palace/fetch-data.mjs
pnpm exec tsx scripts/summer-palace/build-models.ts

# 同步到本地 workerd 模拟 R2（配合 pnpm run build:vinext && pnpm run start:vinext 预览）
pnpm run r2:sync -- --prefix summer-palace --local

# 首次登录 Cloudflare 后同步到线上 R2 存储桶 scenery-assets
pnpm exec cf auth login
pnpm run r2:sync -- --prefix summer-palace
```

## 北京颐和园

目前已完成全园规划的第一期核心中轴与北岸长廊区，覆盖知春亭岛、东堤望山、728 米长廊（含留佳、寄澜、秋水、清遥四座八角亭与雨天遮蔽）、云辉玉宇牌坊、排云门、排云殿、佛香阁八面三层四重檐阁楼、山顶智慧海，以及西北角清晏舫（石舫）。西望可见真实西山余脉与玉泉山玉峰塔借景。按 `M` 打开导览图可直达 8 个视点，也支持链接直达，例如 `/summer-palace?place=云辉玉宇&time=黄昏` 或 `/summer-palace?place=佛香阁&time=清晨`。

### 数据与模型

- 地形取自 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N39 E116 与 N40 E116 图幅，保留 1 角秒原始格网（513 × 513，以昆明湖面 48 米海拔为基准），完整还原万寿山（+62.7 米）、玉泉山（+100.9 米）与西山山脊（+354.7 米）。原始数据署名与生成方式见 [terrain.txt](public/summer-palace/terrain.txt)。
- 湖岸、岛屿、长廊与全园 21 处地标矢量提取自 © OpenStreetMap contributors（ODbL），坐标原点位于东经 116°16′05″、北纬 39°59′31″，输出在 [paths.json](public/summer-palace/paths.json)。
- 佛香阁、排云殿、清晏舫、知春亭、云辉玉宇牌坊、排云门、智慧海与玉峰塔共 8 座建筑使用 [build-models.ts](scripts/summer-palace/build-models.ts) 离线生成带 UV 与细分材质桶的标准二进制 `.glb` 模型并存放于 R2；运行时通过 [materials.ts](scenes/summer-palace/core/materials.ts) 绑定程序化琉璃瓦垄、汉白玉石纹、青灰条石砌体、朱漆木纹、古旧苏式彩画与鎏金书法匾额，配合真三维前景古树、松柏林海、荷塘与真石拱桥装配。日照采用 NOAA 北京经纬度太阳位置算法计算清晨至黄昏光线。

## 宁波东钱湖

默认从小普陀亲水石阶看水上观音。按 M 或点左下角地名打开全湖图，可直达 14 个视点。点「附近步道」以当前位置为中心放大 20 倍，右下角比例尺从 1 公里切换为 50 米。红色箭头标出当前位置和朝向。

场景使用米制坐标。站立视点高出路面 1.62 米，普通步行速度为 1.5 米/秒，触控摇杆支持慢行。按住 Shift 可加速。按 B 或点「泛舟」从附近水域出发，沿陶公堤南侧可驶向韩岭或日月坡。船只不能穿越堤桥。再按 B 就近上岸，按 R 回到小普陀。

| 游览区域 | 推荐路线 |
| --- | --- |
| 霞屿、陶公堤 | 从石阶退回石坪，往左上西侧长桥，从观音侧面走到背后的月窗水榭，再经东岸回到石坪。霞屿禅寺山门可以穿过。场景中堤路中心线约 1.52 公里，自西向东经过影月桥、锁岚桥、二灵桥。 |
| 月波书楼 | 从「月波书楼」沿白石曲桥到东侧长廊，穿过长廊到前院，可从书楼背面的步道绕回桥头。用 `/dongqian?place=月波书楼` 直达。 |
| 日月坡、帆船港 | 从日月坡视点向西北看孤树和灯塔。从草坡南侧接入环湖路，沿绿道向西北，绕到外堤尽头的灯塔，场景内全程约 820 米。也可直达「帆船港」，从泊位间的浮桥看艺术中心。用 `/dongqian?place=日月坡&time=黄昏` 看日落。 |
| 南岸栈道 | 从弯桥内侧的木栈道看日月坡。沿栈道向东接入绿道，过桥回到草坡。地图上的短连接段按通行需要补齐。 |
| 韩岭码头 | 从南岸栈道往东，在跨湾桥东端沿绿道继续前行，经过韩岭码头后接环湖东路。用 `/dongqian?place=韩岭码头&time=黄昏` 看泊位和客船，按 B 可在码头西侧泛舟。 |
| 韩岭美术馆 | 从老街入口沿环湖东路过桥，往湖边走。也可以用 `/dongqian?place=韩岭美术馆` 从人行横道出发，按住 W 沿斑马线经过前庭和中廊到湖边。可在建筑外围走动，展厅和咖啡厅内部暂未开放。 |
| 韩岭水街、老街 | 从「韩岭水街」桥顶下行，沿河穿行。三座桥连通两岸，西边的巷子通往老街入口。用 `/dongqian?place=韩岭老街&time=月夜` 看灯笼和店铺。 |

### 数据与精度

- 山地取自 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) 的 N29 E121 图幅，保留 1 角秒原始格网，覆盖约 16.33 × 16.75 公里。外围岸线和六座小岛按 [ESA WorldCover 2021](https://esa-worldcover.org/en/data-access) 的 10 米水体分类提取。港池、堤岸接头和韩岭河口局部修正。详见[数据署名和再生成方法](public/dongqian/terrain.txt)。
- [堤路、岛屿和建筑](https://www.openstreetmap.org/#map=17/29.76775/121.66398)及[帆船港](https://www.openstreetmap.org/way/974908335)使用 © OpenStreetMap contributors 的数据。[投影后的矢量数据](public/dongqian/paths.json)以 [ODbL](https://www.openstreetmap.org/copyright) 提供，[提取脚本](scripts/dongqian_paths.py)保留要素 ID。坐标原点为东经 121°39′50″、北纬 29°46′01″，X 向东，Z 向南。三座桥的地图路段含引坡，约为 66、50、84 米。参考[陶公堤和小普陀沿线照片](https://www.meipian.cn/54g3gdg3)，影月桥、锁岚桥、二灵桥分别建成五孔、单孔和单孔，桥面高差、孔径和路宽按图估算。
- 月波书楼以地图中的池塘和曲桥为定位依据。池岸按桥底和廊基调整，书楼、院落、廊道与连接步道按照片推估，只开放外部步道和长廊。
- 日照采用 [NOAA 太阳位置近似算法](https://gml.noaa.gov/grad/solcalc/solareqns.PDF)，按东钱湖坐标和夏至前后的固定日期计算。清晨、正午、黄昏、烟雨分别对应北京时间 06:00、11:45、18:00、10:00。岸边和桥下的水面按遮挡范围减弱波纹，水深没有实测数据。
- 水上观音用 Blender 建模，水面以上约 10 米，参考[霞屿游记](https://you.ctrip.com/travels/479/3980952.html)和[小普陀照片](https://you.ctrip.com/sight/ningbo83/25870.html)。山门、殿宇和水榭的立面与尺寸按照片估算。
- 日月坡至帆船港采用[地图岸线](https://www.openstreetmap.org/way/163383197)的 186 个点，结合[跨湾桥](https://www.openstreetmap.org/way/1107873414)、[环湖绿道](https://www.openstreetmap.org/way/1107873418)与[栈道](https://www.openstreetmap.org/way/974908336)定位。场景中桥面中心线约 240 米，桥高、分跨、灯杆和栏杆为估算。日月坡按[中国宁波网孤树照片](https://news.cnnb.com.cn/system/2025/07/09/030682699.shtml)重建四根主干。树位、冠幅和坡高尚无实测数据。
- 灯塔位于防波堤端头，造型参考[灯塔实拍](https://intotravelchina.com/upload/1/resort/1752046251150.webp)，塔高与位置为估算。帆船港的 39 条支桥按地图中心线布置，水电桩等参考[码头设施记录](https://www.china-yaoli.com/h-nd-201.html)，19 艘停泊船的位置与型号为示意。艺术中心的外形与地形参考[场地航拍](https://www.vrqjcs.com/p/de576b6fa8f56274)和[中国摄影家协会介绍](https://www.cpanet.org.cn/detail_news_85180.html)推估。
- [南岸绿道东段](https://www.openstreetmap.org/way/1198164020)按折线长度约 1,012 米。它从跨湾桥东端延伸到[环湖东路](https://www.openstreetmap.org/way/1198164024)，途经[韩岭主码头](https://www.openstreetmap.org/way/974951057)和[小码头](https://www.openstreetmap.org/way/974950582)。码头与泊位采用地图轮廓，岸上接线、护栏和设施位置按通行需要和[水上班船照片](https://news.cnnb.com.cn/system/2022/03/18/030338574.shtml)估算。河口两侧人行道参考地图上的桥段 985839347 和 985839350。
- 韩岭美术馆用[地图标注](https://www.openstreetmap.org/node/13707977761)定位，依据[隈研吾建筑都市设计事务所的图纸和实景照片](https://kkaa.co.jp/en/project/hanling-museum-of-art/)估读建筑宽约 60 米、进深约 49 米、高约 18 米。通廊和两翼轮廓参考[首层平面图](https://kkaa.co.jp/img/2022/06/745f9b6c43fb8063f9230d63a18f8fc7.jpg)。折顶、立面、草坪和栏杆按资料重建，树位、照明、材质和玻璃反射为模拟效果。
- 韩岭水街约 145 米，老街可走约 137 米，参考[设计方图纸与照片](https://www.archiposition.com/items/5ca42b0543)、[韩岭报道](https://news.cnnb.com.cn/system/2019/10/22/030094947.shtml)及[宁波日报](https://epaper.cnnb.com.cn/nbrb/pc/content/202512/10/content_250643.html)。入口两侧店面也参考[普及设计项目资料](https://www.pjd-hz.com/pjd/project/2.html)。河宽、桥位、商铺排列和建筑高度按资料推估。

可步行范围限于已建模的步道、码头、石坪、草坡和街巷。远岸村落与植被按程序生成。地图和卫星产品各有采集时间与定位误差，水位也随季节变化。本场景仅供虚拟游览，不能用于实地导航。

## 杭州西湖

可游览湖区东西约 2.8 公里、南北约 3.2 公里。岸线参照[西湖的尺度与地理格局](https://www.eco.gov.cn/news_info/40315.html)手工绘制，湖外山脊使用 Copernicus 数字地表模型。下文中的路线长度均按场景中心线计算。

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
| 移动、加速 | WASD 或方向键，按住 Shift 加速 |
| 环视、缩放 | 按住鼠标拖动（平滑阻尼），或用 Q、E 转向；滚轮缩放、双击复位焦距 |
| 切换时段天气 | 1–5 数字键或右上角内联时段条（不打断移动） |
| 切换观景点 | `[` / `]` 快速步进，M 打开侧滑导览地图（支持缩放拖拽），R 回到起点 |
| 泛舟、就近上岸 | B 或右上角按钮 |
| 纯净观景、全屏、指南 | H 隐藏/显示界面（Esc 恢复），F 全屏，`?` 操作参考 |

手机上用左下角摇杆移动，滑动画面转向。点当前位置可打开地图。右上角可切换光照、开启环境音和进入全屏。

## Blender 建模

东钱湖的水上观音使用以下命令导出到 `public/dongqian/xiayu-guanyin.glb`。浏览器直接加载模型。

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/dongqian_guanyin.py
```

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

[画廊首页](app/page.tsx)展示 [destinations.ts](components/tours/destinations.ts) 中注册的全部景区，[西湖入口](app/west-lake/page.tsx)、[东钱湖入口](app/dongqian/page.tsx) 和 [颐和园入口](app/summer-palace/page.tsx) 分别使用[景区配置](components/tours/)按需加载各自的场景模块，共用[漫游界面](components/tour.tsx)与[控制逻辑](scenes/create-lake.ts)。静态与 R2 二进制资产路径统一由 [shared/assets.ts](shared/assets.ts) 解析，经 [app/r2/[...key]/route.ts](app/r2/[...key]/route.ts) 提供缓存与 Range 响应。场景把景区数据交给通用引擎和模型。引擎、模型和共享工具不直接引用页面或景区，`pnpm lint` 会检查这些依赖。

| 要修改的内容 | 从这里开始 |
| --- | --- |
| 地图、工具栏、弹窗、触屏摇杆 | [components](components/) |
| R2 代理路由、Workers 配置与同步脚本 | [route.ts](app/r2/[...key]/route.ts)、[cloudflare.config.ts](cloudflare.config.ts)、[r2-sync.mjs](scripts/r2-sync.mjs) |
| 渲染循环、暂停、窗口尺寸、资源释放 | [engine/core/runtime.ts](engine/core/runtime.ts) |
| 键鼠与触控、移动惯性、第一人称视角 | [controls](engine/controls/)、[physics](engine/physics/)、[camera](engine/camera/) |
| 天空、湖面、雨、环境音、自适应分辨率 | [environment](engine/environment/)、[audio](engine/audio/)、[performance](engine/performance/) |
| 亭塔、桥、船、船工、植物、材质 | [models](models/) |
| 资源路径解析、可重复随机序列和实例合批 | [shared](shared/) |
| 颐和园场景、地形、长廊与核心地标 | [world.ts](scenes/summer-palace/world.ts)、[config](scenes/summer-palace/config/)、[terrain](scenes/summer-palace/terrain/)、[core](scenes/summer-palace/core/)、[scripts](scripts/summer-palace/) |
| 东钱湖场景、观景点与通行规则 | [world.ts](scenes/dongqian/world.ts)、[config](scenes/dongqian/config/)、[walk.ts](scenes/dongqian/walk.ts) |
| 东钱湖山体、陶公堤、霞屿、韩岭与帆船码头 | [terrain](scenes/dongqian/terrain/)、[causeway](scenes/dongqian/causeway/)、[xiayu](scenes/dongqian/xiayu/)、[hanling](scenes/dongqian/hanling/)、[marina](scenes/dongqian/marina/) |
| 西湖场景装配、地标按需加载 | [world.ts](scenes/west-lake/world.ts)、[districts.ts](scenes/west-lake/districts.ts) |
| 岸线、景点、遮雨范围、步行和泛舟边界 | [config](scenes/west-lake/config/)、[walk.ts](scenes/west-lake/walk.ts) |
| 苏堤、曲院风荷、平湖秋月、宝石山 | [sudi](scenes/west-lake/sudi/)、[quyuan](scenes/west-lake/quyuan/)、[pinghu](scenes/west-lake/pinghu/)、[baoshi](scenes/west-lake/baoshi/) |
| 地形、林带、城市轮廓、环湖步道 | [terrain](scenes/west-lake/terrain/)、[avenues](scenes/west-lake/avenues/) |

### 新增或移动观景点

东钱湖在 [waypoints.ts](scenes/dongqian/config/waypoints.ts) 配置菜单，在 [layout.ts](scenes/dongqian/config/layout.ts) 定义堤轴和世界坐标的转换，通行测试在 [dongqian.test.ts](tests/dongqian.test.ts)。以下以西湖为例。

1. 在 [waypoints.ts](scenes/west-lake/config/waypoints.ts) 中用稳定的键定义名称、简介、位置和初始视角。对象的声明顺序决定菜单顺序。原有 `?place=` 链接按中文名解析。
2. 需要独立地图标注时，在同一文件的 `mapLabels` 中加入该键和标签偏移。附近的多个视点可以共用一个地图标注。需要精确判断室内区域时，核对 `region` 和景点的通行边界。
3. 场景按米计量，水面高度为 0，+X 向东，+Z 向南。让模型和通行判断复用同一套坐标与高度。曲院风荷的局部坐标见 [layout.ts](scenes/west-lake/quyuan/layout.ts)，出入口和船只避让范围也在这里。
4. 更新 [路线测试](tests/navigation.test.ts)，运行 `pnpm test`。在浏览器里检查地图跳转、实际步行、乘船和上岸，再检查烟雨和月夜下的照明与倒影。

两地共享的纹理、西湖的 GLB 和高程文件保留在 [public/lake](public/lake/)，便于现有资源网址和建模脚本继续使用。更换纹理时，保留 `trees.webp` 和 `foothills.webp` 的白色天空遮罩。`clouds.webp` 的红色通道用于估算云层厚度。
