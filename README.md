# dsh-cost-meter · 对话费用

DeepSeek Harness 插件：在左侧边栏放一个 **费用** 按钮，点开后在主区域查看当前对话和所有对话的 token 消耗与估算费用。

## 功能

- **左侧边栏按钮**：边栏的全局面板列表里出现「费用」（英文界面为「Cost」）。点击后打开费用页。
- **当前对话**：显示估算费用、输入（未命中缓存 / 命中缓存）、缓存写入、输出（含思考）的 token 数与分项费用，以及模型调用次数、缓存命中率、最近一轮、上下文压缩和（DeepSeek 分时）空闲时段节省。
- **全部对话**：列出所有会话的估算费用，点击任意一行回到该对话；顶部给出已统计对话的合计。
- **按模型**：一个对话用了多个模型或存在未定价模型时，按模型列出 token 与费用。
- **分时计价**：按每次模型调用发生时的北京时间判断高峰/空闲。高峰为周一至周五（不含法定节假日）9:00–12:00、14:00–18:00，其余（含周末和法定节假日全天）为空闲，DeepSeek 空闲价按半价估算。内置 2026、2027 年放假日期。
- **不联网、不调用模型**：只读取本机会话日志中已有的 token 用量事件。

## 计算口径

- 只统计内置 DeepSeek 价目：`deepseek-flash`（含 `deepseek-v4-flash` 等别名）与 `deepseek-v4-pro`。
- 输入（未命中缓存）、输入（命中缓存）、缓存写入、输出分别乘以每百万 token 价目；思考 tokens 是输出的一部分，不重复计费。
- 计费模型调用来自会话日志里的 `assistant/message`、`assistant/attempt`（失败重试）和 `compaction/summary`（上下文压缩，内置 token 计量不计这部分）。同一尝试的流式用量会被最终消息用量替换，不会重复计算。
- 从父会话分叉时继承的历史事件不重复计费。
- 通过 DeepSeek 账号（`deepseek-account`）使用时按等价 API 价格估算；订阅、套餐或赠送额度按实际账单为准。
- 内置 DeepSeek 价目按模型 id 匹配（不区分 provider）：通过其他 provider 或网关调用同名 DeepSeek 模型时，也按 DeepSeek 官方价估算。
- 未包含联网搜索/抓取等按次收费项目，也不含标题生成等没有写入会话日志的辅助调用。

## 安装

在 DSH 的 **插件 → 添加插件** 里输入：

```text
github:HuDreamer/dsh-cost-meter
```

也可以填完整仓库地址 `https://github.com/HuDreamer/dsh-cost-meter`，或在命令行执行：

```sh
dsh plugin --profile <profile> add github:HuDreamer/dsh-cost-meter
```

需要 DSH `0.2.3-alpha.3` 或更新版本。本包没有构建步骤；装好后启用插件并刷新页面。若侧边栏没有出现「费用」，按 DSH 提示重启应用。

### 本地开发

- 桌面版 DSH：在 **插件 → 添加插件** 里填写本包目录的绝对路径。
- DSHM 端侧：内置安装器只接受 npm 包名和 GitHub 地址，不接受本地目录；本地开发请使用上面的 GitHub 安装方式，或手动把本包登记为 profile bundle。

## 配置

在 profile 的 `cordis.patch.yml` 里覆盖 `dsh-cost-meter` 行（覆盖会整块替换 `config`，要保留的字段请一并写出）：

```yaml
- id: dsh-cost-meter
  config:
    timeOfDayPricing: true        # false = 全部按高峰价（保守上限）
    holidays:                     # 追加的北京日期（YYYY-MM-DD），整天按空闲价
      - '2028-01-01'
    models:                       # 自定义 / 覆盖价格，单位：元 / 百万 tokens
      deepseek-v4-pro:            # 也支持 provider/model 形式的键
        input: 9
        cacheRead: 0.3
        cacheWrite: 9
        output: 27
        offPeak:
          input: 4.5
          cacheRead: 0.15
          cacheWrite: 4.5
          output: 13.5
    fallback:                     # 所有未定价模型都用它
      input: 2
      cacheRead: 0.5
      output: 8
```

不配置也能用：默认显示人民币、启用分时计价、使用内置 DeepSeek 价目。

## 已知限制

- 估算值仅供参考，以官方账单为准。内置价目核对日期为 2026-11-08，可能随官方调价而过时。
- 仅统计已经出现在会话列表摘要里的投影值：安装插件前创建的旧对话，需要打开一次后才显示费用。
- 含未定价模型的对话，金额后带 `+`，未定价部分不计入合计；页面顶部的「已统计对话合计」只包含已有数据的对话，不完整时会给出提示。
- 子代理会话是独立对话，在列表中单独显示，不会自动并入父对话合计（列表合计会包含它们各自的行）。
- 只支持人民币和 DeepSeek 内置价目；其他模型可用 `models` 或 `fallback` 配置价格。

## 致谢

折叠逻辑、DeepSeek 价目与节假日表改编自 [leecisen/dsh-token-bill](https://github.com/leecisen/dsh-token-bill)（MIT）。本项目只保留了基础的单币种、DeepSeek 计价和侧边栏面板部分，并增加了「费用」侧边栏入口与当前/全部对话页面。
