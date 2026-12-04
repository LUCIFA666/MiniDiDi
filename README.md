# MiniDiDi 缩微滴滴

同济大学《综合设计与实践 C》课程项目：模拟一个无人出租车系统。乘客随机叫车，服务端调度 5 辆数字车接送，网页用 3D 实时显示。MATLAB 模拟车和手机也可以作为车辆接入，与数字世界同步。

![运行界面](docs/assets/dashboard.jpg)

## 功能

- **数字世界**：默认同济大学嘉定校区 31×23 简化路网，可切换原 23×19 经典地图，5 辆车自动接单、送达
- **调度**：最近空车 / 匈牙利算法批量分配，可对比
- **寻路**：A* 加时空预约，车辆互不碰撞
- **3D 展示**：Three.js，不支持 WebGL 时切换 2D
- **MATLAB 车 M01**：差速模型 + 航向控制，与服务端同步位姿并参与接单
- **手机 P01**：Android App，用惯性传感器估计位姿并上传

## 嘉定校区地图

默认使用参照[学校基建处平面图](https://jjc.tongji.edu.cn/xqpmt/jdxq.htm)描绘的校园道路、水系和建筑片区；地图右上角可切换“嘉定校区 / 经典网格”。车辆在对应服务端路网上寻路和运输。

这是课程仿真示意，站点为仿真任务点，距离为归一化仿真单位，不等于实际校园米数。当前未做 GPS 标定或高精度测绘，不能用于实车导航。3D 校园采用平面校园底图与动态车辆，尚未精细重建立体楼宇。详见 [地图来源、精度与生成方式](docs/CAMPUS_MAP.md)。

![嘉定校区仿真地图](docs/assets/jiading-preview.jpg)

## 从数字车到真车

系统里的车分几个层次，一层比一层接近真实车辆：

1. **数字车 V01–V05**：只存在于服务端。服务端说去哪一格，它就直接到那一格，没有转向和速度的过程。
2. **MATLAB 模拟车 M01**：扮演"真车"。它有自己的运动模型，转弯、加减速都要时间，靠控制算法把车开到目标点。服务端不能直接移动它，只能等它报告"已到达"后再派下一步。这就是数字孪生：外面有一辆车，数字世界里有它的影子，两边保持同步。
3. **手机 P01**：用真实的传感器数据估计位置，人拿着手机走动，网页上的 P01 跟着动。
4. **树莓派实物车**（课程进阶任务，未做）：把 MATLAB 车换成真正的小车，接入方式不变。

服务端负责全局的事：用 A* 规划路线、避开其他车、派单。车辆端负责把车开过去。

## 运行演示

5 辆数字车（V01–V05）和 MATLAB 模拟车（紫色 M01）同时运行：黄色三角是等车的乘客，五角星是乘客目的地，彩色线是车辆规划的路线。动图为 1.5 倍速，记录了 M01 从接单、接到乘客到送达的完整过程，全程无碰撞。

![运行演示](docs/assets/matlab_demo.gif)

## 运行

```bash
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build
./build/minididi --host 0.0.0.0 --port 8080 --web web
```

打开 <http://localhost:8080>。Windows 可双击 `启动演示.cmd`。

MATLAB 车：进入 `clients/matlab`，运行 `run_twin('http://服务端IP:8080')`。

手机：用 Android Studio 编译 `clients/android`，在 App 中填入服务端地址。

## 目录

```text
server/           C++ 服务端
web/              网页界面
clients/matlab/   MATLAB 模拟车
clients/android/  Android App
docs/             接口、架构、分工
```

## To Do

**已完成**

- [x] 数字世界：5 辆车自动接单送达，两种调度策略，A* 寻路且无碰撞（`server/`）
- [x] 3D 网页展示（`web/`）
- [x] MATLAB 模拟车：已在 MATLAB R2026a 上实测，能接单、送达，0 碰撞（`clients/matlab/`）
- [x] 运行演示动图（`docs/assets/matlab_demo.gif`）
- [x] 两种调度策略的对比数据（`experiments/`）
- [x] Android App 代码（`clients/android/`）

**待完成**

- [ ] 手机 App 真机测试
- [ ] 服务端、MATLAB、手机三端一起联调
- [ ] 技术报告、介绍 PPT（正文 ≤ 5 页）、演示视频（≤ 5 分钟）
- [ ] 第 8 周中期检查，第 16 周期末汇报

**写报告用的资料**

| 内容 | 位置 |
| --- | --- |
| 接口说明 | `docs/API.md` |
| 系统架构与算法（调度、寻路、MATLAB 控制） | `docs/ARCHITECTURE.md` |
| 调度策略对比数据 | `experiments/` |
| 运行截图与演示动图 | `docs/assets/` |
