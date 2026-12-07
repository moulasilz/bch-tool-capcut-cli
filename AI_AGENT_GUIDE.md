# Hướng dẫn Tích hợp CapCut CLI cho AI Agent

Tài liệu này hướng dẫn cách kết nối và sử dụng bộ công cụ `capcut-cli` cho các AI Agent (Antigravity, Cursor, Claude Desktop, Windsurf, LangChain, AutoGen...).

---

## 1. Kiến trúc dành cho AI Agent

Dự án cung cấp 4 phương thức để AI Agent tương tác với CapCut:

1. **Model Context Protocol (MCP) Server**: AI Agent gọi các tool trực tiếp (Function Calling) chuẩn MCP.
2. **Agent Skill (`capcut-edit`)**: Cung cấp tri thức chuyên sâu, quy trình chuẩn (runbook) và lệnh tối ưu cho LLM.
3. **Stateless JSONL Queue (`capcut serve`)**: Dành cho kịch bản tự động hóa hàng loạt từ n8n, Make, webhook backend.
4. **Python Agent SDK (`python/`)**: Dành cho agent viết bằng Python (LangChain, LlamaIndex, CrewAI).

---

## 2. Model Context Protocol (MCP Server)

File server: `d:\Long\CodingProject\capcut-cli\mcp-server.mjs`

### Các Tools MCP cung cấp:
| Tool Name | Mô tả |
| :--- | :--- |
| `capcut_list_projects` | Liệt kê danh sách tất cả các dự án CapCut/JianYing trên máy |
| `capcut_doctor` | Kiểm tra môi trường hệ thống, thư mục CapCut, FFmpeg, Whisper |
| `capcut_get_info` | Lấy chi tiết thông số (độ phân giải, fps, thời lượng, số track) |
| `capcut_init_project` | Khởi tạo dự án mới với tỷ lệ khung hình (`16:9`, `9:16`, `1:1`...) |
| `capcut_quickstart` | Tạo ngay project từ file video, audio hoặc file SRT |
| `capcut_add_text` | Thêm chữ/văn bản với màu sắc, kích thước font, thời gian cụ thể |
| `capcut_import_srt` | Nhập file phụ đề SRT vào timeline |
| `capcut_add_media` | Chèn video hoặc audio vào timeline |
| `capcut_lint_project` | Quét kiểm tra lỗi timeline, tự động sửa lỗi (`fix: true`) |
| `capcut_list_tracks` | Xem danh sách track và các đoạn cắt (segments) |
| `capcut_batch_edit` | Thực thi một chuỗi lệnh chỉnh sửa giao dịch (transactional) |
| `capcut_execute_command` | Chạy bất kỳ lệnh nâng cao nào của CLI |

### Cấu hình cho các Agent / Client:

#### A. Google Antigravity (Đã cấu hình tự động)
Đã được lưu vào `%USERPROFILE%\.gemini\config\mcp_config.json`:
```json
{
  "mcpServers": {
    "capcut": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["D:\\Long\\CodingProject\\capcut-cli\\mcp-server.mjs"]
    }
  }
}
```

#### B. Claude Desktop
Thêm vào file cấu hình `%APPDATA%\Claude\claude_desktop_config.json`:
```json
{
  "mcpServers": {
    "capcut": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["D:\\Long\\CodingProject\\capcut-cli\\mcp-server.mjs"]
    }
  }
}
```

#### C. Cursor IDE
Tạo file `.cursor/mcp.json` trong workspace hoặc cấu hình trong Settings > Features > MCP:
```json
{
  "mcpServers": {
    "capcut": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["D:\\Long\\CodingProject\\capcut-cli\\mcp-server.mjs"]
    }
  }
}
```

---

## 3. Agent Skill (`capcut-edit`)

Skill đã được tích hợp sẵn tại `skills/capcut-edit/`:
- Dạy cho AI Agent quy tắc **Progressive Disclosure** (chỉ đọc tóm tắt, không dump toàn bộ JSON lớn gây tràn token context).
- Cung cấp các script tạo keyframe chuyển động (Ken Burns effect), cắt video dài thành short (`long-to-short.sh`), thêm hiệu ứng chuyển cảnh (`fade-in.sh`, `fade-out.sh`).
- Hỗ trợ câu lệnh cả tiếng Anh và tiếng Việt/tiếng Trung.

---

## 4. Tích hợp Python Agent (LangChain / LlamaIndex / CrewAI)

Cài đặt package:
```bash
cd d:\Long\CodingProject\capcut-cli\python
pip install -e .
```

Ví dụ một công cụ (Tool) cho LangChain / CrewAI:
```python
from langchain.tools import tool
import capcut

@tool
def create_capcut_short(project_name: str, video_path: str, srt_path: str = None) -> str:
    """Tạo một dự án CapCut tỷ lệ 9:16 cho video ngắn từ file video và phụ đề."""
    kwargs = {"video": video_path, "ratio": "9:16"}
    if srt_path:
        kwargs["srt"] = srt_path
    res = capcut.run("quickstart", project_name, **kwargs)
    return f"Đã tạo project tại: {res['draft_path']}"

@tool
def add_caption_to_project(project_name: str, start: str, duration: str, text: str) -> str:
    """Thêm đoạn text phụ đề vào timeline dự án CapCut."""
    capcut.run("add-text", project_name, start, duration, text, font_size=15)
    return f"Đã thêm text '{text}' từ {start} trong {duration}"
```
