# 日语文本清洗工具

自動的に未クリーニングの日本語テキストを整形するWebアプリケーション。Unicode正規化、全角半角変換、空白正規化、句点統一など16種類のクリーニングルールを搭載。

**[English](#english) | [中文](#中文)**

---

## 中文

### 功能概览

- **16 步 Pipeline 清洗引擎**：Unicode 正规化 → 全角半角 → 片假名 → 引号状态机 → 括号 → 标点 → 单句成行 → 空行处理等，按严格顺序执行
- **三种清洗模式**：深度清洗（专业文本分析）、标准清洗（通用文本处理）、轻量清洗（日常阅览优化）
- **批量文件处理**：支持拖放上传多个 TXT 文件，一键批量清洗，JSZip 压缩打包导出
- **编码自动检测**：自动识别 UTF-8 / ShiftJIS / EUC-JP 编码，也支持手动指定
- **API 服务**：提供 `POST /api/v1/clean` 接口，固定深度清洗模式，可集成至 Agent 或工作流
- **API Key 鉴权**：支持 Bearer Token 和 Query Parameter 两种鉴权方式

### 在线体验

访问部署地址即可使用，无需安装。

### 本地开发

**前置要求**：Node.js 20+、pnpm 9+

```bash
# 克隆仓库
git clone https://github.com/<your-username>/japanese-text-cleaner.git
cd japanese-text-cleaner

# 安装依赖
pnpm install

# 启动开发服务（端口 5000）
pnpm dev
```

### 生产构建

```bash
pnpm build
pnpm start
```

### 环境变量

复制 `.env.example` 为 `.env.local`：

```bash
cp .env.example .env.local
```

| 变量 | 说明 | 默认值 |
|------|------|--------|
| `CLEAN_API_KEY` | v1 API 鉴权密钥，留空关闭鉴权 | 空 |
| `PORT` | 服务端口 | `5000` |
| `COZE_PROJECT_ENV` | 运行环境 `DEV` / `PROD` | `DEV` |

### 项目结构

```
├── docs/                        # 文档
│   └── skill-japanese-text-cleaner.md   # 通用设计 Skill
├── scripts/                     # 构建/启动脚本
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── clean/route.ts          # 前端清洗 API
│   │   │   └── v1/clean/route.ts       # Agent 专用 API（固定深度清洗）
│   │   ├── layout.tsx
│   │   ├── page.tsx                    # 主页面
│   │   └── globals.css
│   ├── components/ui/           # shadcn/ui 组件库
│   ├── hooks/
│   │   ├── use-japanese-cleaner.ts     # 清洗逻辑 Hook
│   │   └── use-mobile.ts
│   ├── lib/
│   │   ├── japanese-cleaner.ts         # 核心清洗引擎（纯函数，零依赖）
│   │   └── utils.ts
│   └── server.ts                       # 自定义服务器入口
├── .env.example
├── package.json
└── tsconfig.json
```

### 核心模块说明

#### 清洗引擎 `src/lib/japanese-cleaner.ts`

纯函数设计，零外部依赖，可独立打包。签名：

```typescript
cleanJapaneseText(input: string, options: CleanOptions): CleanResult
```

16 步 Pipeline 执行顺序：

1. Unicode 正规化 (NFKC)
2. HTML 标签移除
3. 全角→半角转换（英数字）
4. 半角片假名→全角
5. 换行符统一 (CRLF→LF)
6. 分隔线块删除
7. 控制字符移除
8. 引号规范化（状态机）
9. 括号规范化
10. 标点规范化
11. 行首尾空白去除
12. 非日文括号内容删除（栈式解析）
13. 长音符号统一
14. 连续空格合并
15. 单句成行（两阶段算法）
16. 空行处理

#### v1 API `src/app/api/v1/clean/route.ts`

专为 Agent / 工作流设计的清洗接口，固定深度清洗模式。

**请求**：`POST /api/v1/clean`

```json
{
  "text": "吾輩は猫である。名前はまだ無い。",
  "source_encoding": "auto"
}
```

也支持文件 base64 传入和批量模式，详见 [API 文档](#api-文档)。

### API 文档

#### URL

```
POST /api/v1/clean
```

#### 认证

| 方式 | 格式 |
|------|------|
| Header | `Authorization: Bearer <api_key>` |
| Query | `?api_key=<api_key>` |

未配置 `CLEAN_API_KEY` 环境变量时，鉴权自动关闭。

#### 请求体

**单文本（直接传字符串）**

```json
{ "text": "清洗対象のテキスト" }
```

**单文本（文件 base64，自动检测编码）**

```json
{
  "file_base64": "5q2j5bi444Gv...",
  "source_encoding": "auto"
}
```

`source_encoding` 可选值：`auto`（默认）、`utf-8`、`shift_jis`、`euc-jp`

**批量模式**

```json
{
  "items": [
    { "text": "第一段" },
    { "file_base64": "...", "source_encoding": "shift_jis" }
  ]
}
```

最多 100 条。

#### 响应体

**成功**

```json
{
  "success": true,
  "data": {
    "cleaned": "吾輩は猫である。\n名前はまだ無い。",
    "stats": {
      "originalLength": 16,
      "cleanedLength": 17,
      "removedChars": -1,
      "appliedRules": ["Unicode正规化 (NFKC)", "单句成行"]
    },
    "detectedEncoding": "utf-8 (direct)"
  }
}
```

#### 错误码

| code | 说明 |
|------|------|
| `EMPTY_TEXT` | 文本为空 |
| `MISSING_INPUT` | 未提供 text 或 file_base64 |
| `INVALID_BASE64` | base64 解码失败 |
| `EMPTY_ITEMS` | items 数组为空 |
| `TOO_MANY_ITEMS` | 超过 100 条 |
| `AUTH_FAILED` | API Key 无效 |
| `INTERNAL_ERROR` | 服务内部错误 |

### Python 调用示例

```python
import requests

API_URL = "http://localhost:5000/api/v1/clean"
API_KEY = "your-api-key"

def clean_text(raw_text: str) -> str:
    response = requests.post(
        API_URL,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {API_KEY}",
        },
        json={"text": raw_text},
        timeout=30,
    )
    result = response.json()
    if result.get("success"):
        return result["data"]["cleaned"]
    raise Exception(f"清洗失败: {result.get('error')}")
```

### 技术栈

| 层级 | 技术 |
|------|------|
| 框架 | Next.js 16 (App Router) |
| UI | React 19 + shadcn/ui |
| 样式 | Tailwind CSS 4 |
| 语言 | TypeScript 5 (strict) |
| 批量导出 | JSZip |
| 包管理 | pnpm（禁止 npm/yarn） |

### License

[MIT](./LICENSE)

---

## English

### Overview

A web application for automated Japanese text cleaning. Supports 16 pipeline rules including Unicode normalization, full-width/half-width conversion, quote normalization (state machine), bracket content removal (stack parser), sentence-per-line formatting, and more.

### Features

- **16-step Pipeline Engine**: Pure function with zero dependencies, independently packagable
- **3 Cleaning Modes**: Deep / Standard / Light presets for different use cases
- **Batch File Processing**: Drag-and-drop upload, batch clean, JSZip export
- **Auto Encoding Detection**: UTF-8 / ShiftJIS / EUC-JP with manual override
- **API Service**: `POST /api/v1/clean` with fixed deep-cleaning mode, Bearer Token auth
- **Responsive UI**: Desktop dual-panel + mobile single-column layout

### Getting Started

```bash
git clone https://github.com/<your-username>/japanese-text-cleaner.git
cd japanese-text-cleaner
pnpm install
pnpm dev
```

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `CLEAN_API_KEY` | API authentication key (empty = no auth) | - |
| `PORT` | Server port | `5000` |
| `COZE_PROJECT_ENV` | Runtime environment `DEV` / `PROD` | `DEV` |

### Tech Stack

Next.js 16 · React 19 · TypeScript 5 · shadcn/ui · Tailwind CSS 4 · JSZip · pnpm

### License

[MIT](./LICENSE)
