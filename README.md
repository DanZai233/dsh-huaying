# 花影 · Huaying

给 DeepSeek Harness 的对话窗口添一片花海。五瓣花从窗口上缘缓缓飘落，星光在花隙和暗处闪烁。在「花影」里就能切换 DSH 的深浅主题，再单独选择花色。

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/preview.png">
  <img src="assets/huaying.gif" alt="花影月蓝配色动态预览，蓝紫色五瓣花在闪烁的星光中缓缓飘落" width="864">
</picture>

「月蓝」原画预览 · [14 秒循环动图](assets/huaying.gif) · [静态图](assets/preview.png)

预览展示完整的花色和星光。安装后，壁纸默认以 48% 的浓度和 0.75 倍速播放，方便阅读对话。

## 安装

在 DeepSeek Harness 0.3.0-rc.4 桌面端和 Web 端测试。下载 [最新版本的安装包](https://github.com/DanZai233/dsh-huaying/releases/latest/download/dsh-huaying.tgz) 后，在下载目录执行以下命令。桌面端使用 desktop，Web 端把 desktop 换成 web。

```sh
dsh plugin --profile desktop add ./dsh-huaying.tgz
```

也可直接从 GitHub 安装。

```sh
dsh plugin --profile desktop add github:DanZai233/dsh-huaying#v1.1.0
```

如果 macOS 的终端里找不到 dsh，可以使用桌面版内置的命令行。

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add ./dsh-huaying.tgz
```

如果客户端没有自动刷新，请保存工作并重新打开对应的 DeepSeek Harness 窗口。

## 调节花影

打开 **设置 → 花影**。所有调整立即生效，并保存在当前客户端。想看清夜空里的花瓣和星光，推荐先选「深色」和「月蓝」。

| 选项 | 用法 |
| --- | --- |
| 界面主题 | 跟随系统、浅色或深色。与 DSH 的通用设置同步，切换后文字、菜单和输入框一起变色。 |
| 显示花海壁纸 | 随时开关。关闭后恢复原有背景。 |
| 花朵配色 | 月蓝、藤紫、樱粉、青瓷。只改变壁纸颜色。 |
| 花海浓度 | 10% 到 85%。阅读长文时可以调至 30%。 |
| 动态效果 | 可选跟随系统、播放或静止。默认尊重系统的「减少动态效果」。 |
| 飘落速度 | 0.25 倍到 1.5 倍。 |
| 星光闪烁 | 关闭后保留静态星点，花朵仍可继续飘落。 |
| 重置壁纸 | 恢复默认花色、浓度、速度及播放选项，保留当前界面主题。 |

安装时沿用 DSH 当前的界面主题。关闭或卸载壁纸后，手动选过的界面主题仍然有效。若要恢复由操作系统决定明暗，在「界面主题」下选择「跟随系统」。

开启花影时会暂时隐藏 Open Sea 和 Wallpaper Engine 的背景图层，保留它们的设置。如果还有其他皮肤改变界面颜色，建议一次启用一个。隐藏其他插件的画面不会停止它们自身的渲染。

## 卸载

```sh
dsh plugin --profile desktop remove dsh-huaying
```

## 实现与隐私

花影在客户端用 Canvas 2D 绘制花瓣纹理、光点与落花。不可见的页面暂停绘制。插件不读取对话或工作区文件，不注册模型工具，不访问外部网络。无需 Wallpaper Engine、视频播放器或独立桌面程序。

仓库包含可直接使用的客户端模块。修改 src 后运行以下命令，不需要安装第三方依赖。

```sh
npm run build
npm test
npm pack
```

壁纸灵感来自小红书创作者「mikasa是我妈」的[启动界面分享](https://www.xiaohongshu.com/explore/6b2b494d000000000c00fca1)。花朵、星光和动画均由代码重新绘制，包内没有原视频或音轨。花影是社区插件，与 DeepSeek 官方无隶属关系。

## English

Huaying renders falling blossoms and starlight behind conversations in DeepSeek Harness. Download [dsh-huaying.tgz](https://github.com/DanZai233/dsh-huaying/releases/latest/download/dsh-huaying.tgz) and run `dsh plugin --profile desktop add ./dsh-huaying.tgz`. Use the web profile for a local web instance. Open **Settings → Huaying** to select the DSH theme, choose one of four flower colors and adjust opacity, motion, speed and twinkle. Your theme selection is shared with DSH and persists after a wallpaper reset or uninstall. Rendering is local and leaves your chat content untouched.
