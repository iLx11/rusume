import { initial, item, rich, section, type Item, type Resume } from './model'

const paragraph = (text: string) => `<p>${rich(text)}</p>`
const bullets = (lines: [label: string, text: string][]) =>
  `<ul>${lines.map(([label, text]) => `<li><strong>${rich(label)}：</strong>${rich(text)}</li>`).join('')}</ul>`
const group = (title: string, icon: Item['icon'], entries: Item[]) => ({ ...section(title, entries), icon })

// A standalone fixture: no imported résumé, personal files, or external assets.
export function exampleResume(): Resume {
  const d = initial()
  d.name = '示例简历 · 虚构资料'
  d.style = { ...d.style, color: '#0b655e', heading: 18, gap: 18, line: 1.62, art: true }
  const profile = d.sections[0]
  profile.items = [
    item('示例候选人', '', '', '嵌入式研发工程师 · 虚构示例'),
    item('candidate@example.invalid', '', '', '', '', 'Mail'),
  ]
  d.sections = [
    profile,
    section('个人简介', [item('', paragraph('面向小型测量与记录设备，负责从原型验证到样机联调。习惯把假设写成测试用例，用可复现的记录定位软硬件问题。'))]),
    section('专业技能', [item('', bullets([
      ['固件开发', '使用 C 和 Cortex-M 开发传感器驱动、采样任务及低功耗状态机。'],
      ['硬件调试', '会使用示波器、逻辑分析仪排查供电、时序和总线问题。'],
      ['验证工具', '用 Python 编写串口回放、测试报告与数据核对脚本。'],
    ]))]),
    section('工作经历', [item('青穗原型实验室（虚构）｜嵌入式工程师', bullets([
      ['样机开发', '负责环境记录样机的采样与掉电保护。将写盘和采样分离，避免存储忙时漏采。'],
      ['交付验证', '设计断电重启、传感器脱落等场景的回归测试，将复现步骤和输出样例整理为交付清单。'],
    ]), '', '2022.10 – 2025.11')]),
    section('教育经历', [item('澄屿应用工程学院（虚构）｜自动化本科', paragraph('毕业设计：用低功耗采集节点记录温室温湿度，并对比不同采样间隔的续航表现。'), '', '2018.09 – 2022.06')]),
    group('硬件与固件项目', 'Layers', [
      item('室内空气质量提示终端', paragraph('在共享工作间显示空气质量趋势，连续超阈值时提示通风，读数回落后自动复位。') + bullets([
        ['采样与提示', '用滚动中值抑制瞬时跳变，以迟滞阈值控制提示灯，避免临界点反复闪烁。'],
        ['故障验证', '模拟传感器断线和读数卡住，区分数据异常与正常超标，并显示对应状态。'],
      ]), 'Cortex-M0+,I²C,滚动中值', '2025.07'),
      item('库房巡检记录器', paragraph('按键触发读数和时间戳记录；写入中断时，启动流程只丢弃未完成的最后一条记录。'), 'RTC,SPI Flash,低功耗', '2024.12'),
    ]),
    group('软件与调试工具', 'Terminal', [
      item('传感器日志浏览器', paragraph('将串口日志转为统一时间轴，标出采样间隔异常，并按时间窗口导出可复现的测试片段。'), 'Python,CSV,日志回放', '2024.08'),
    ]),
  ]
  return d
}
