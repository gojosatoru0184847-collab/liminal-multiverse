# LIMINAL MULTIVERSE — Every Member Has A World

Trải nghiệm website bio team 3D: trang chủ là **Multiverse Hub** với 5 cổng portal,
mỗi thành viên Liminal Team sở hữu một **thế giới 3D riêng** (kiến trúc, ánh sáng,
camera, animation và giao diện profile độc lập).

> ONE TEAM. MULTIPLE WORLDS. EVERY MEMBER HAS THEIR OWN UNIVERSE.

## Chạy thử (local)

Trang dùng ES Modules + WebGL nên **phải chạy qua HTTP**, không mở trực tiếp bằng `file://`.

```bash
# Cách 1: Python (có sẵn trên Termux)
python3 -m http.server 8765
# rồi mở http://localhost:8765

# Cách 2: Node
npx serve .
```

Không cần build — mọi thứ là static HTML/CSS/JS. Three.js và GSAP đã nằm trong
`vendor/` (chạy offline, không phụ thuộc CDN/API trả phí).

## Cấu trúc project

```
index.html                  # Entry: hero, hub, members, projects, about, contact, world view
css/main.css                # Toàn bộ giao diện (dark, accent theo từng world qua --acc)
js/data/members.js          # ★ DỮ LIỆU THẬT + cấu hình world (id, avatar, role, skills, socials...)
js/engine/engine.js         # Renderer, vòng lặp, raycast portal, dispose world, fallback WebGL
js/engine/worlds.js         # Hàm dựng Hub + 5 thế giới riêng biệt
js/audio.js                 # Âm thanh môi trường tự tạo bằng WebAudio (mặc định tắt)
js/app.js                   # Điều phối UI: intro, navigation, vào/ra thế giới, profile
vendor/                     # three.module.min.js + gsap.min.js (đã đóng gói sẵn)
legacy/original-index.html  # Bản index gốc trước khi nâng cấp (lưu giữ để đối chiếu)
avata*.png, zl.png          # Avatar gốc của team/thành viên + icon Zalo (giữ nguyên)
```

## Thêm thành viên / thế giới mới

1. Thêm 1 object vào `MEMBERS` trong `js/data/members.js` (kèm `worldId` mới).
2. Khai báo world tương ứng trong `WORLDS` (index, tên, màu accent, mô tả...).
3. Viết builder riêng trong `js/engine/worlds.js` và đăng ký vào `BUILDERS`.

Portal ở Hub, danh sách thành viên, mục Contact và profile trong thế giới sẽ tự
động render từ dữ liệu — không phải sửa HTML/app.

## Dữ liệu thật (không bịa đặt)

Project gốc chỉ có: họ tên 5 thành viên, avatar và link Zalo. Toàn bộ dữ liệu đó
được giữ nguyên 100%. Role / mô tả / kỹ năng / dự án chưa có trong dữ liệu gốc
nên đang để trống — UI tự ẩn các mục trống. Khi có thông tin thật, chỉ cần bổ
sung vào `js/data/members.js` (`role`, `description`, `skills`, `projects`).

| # | Thành viên | Avatar | World | Zalo |
|---|-----------|--------|-------|------|
| 1 | Hải Hậu | avata1.png | 01 · Chrome Dimension | Có (link Zalo) |
| 2 | Trần Đức | avata2.png | 02 · Cosmic Void | Có (link Zalo) |
| 3 | Hoàng Lâm | avata3.png | 03 · Abandoned Future | Có (link Zalo) |
| 4 | Minh Trí | avata4.png | 04 · Digital Dream | Có (link Zalo) |
| 5 | Anh Thế | avata5.png | 05 · Neon Frontier | Có (link Zalo) |
| 6 | Anh Định | avata6.jpg | 06 · Sunset Reach | Có (link Zalo) |

## Tính năng

- **Hub 3D**: 5 portal (khung chrome, avatar, mảnh vỡ quay) — hover phát sáng,
  click để camera bay xuyên cổng vào thế giới. Kèm lưới thẻ portal cho mobile/no-WebGL.
- **5 thế giới riêng**: Chrome Dimension (hành tinh + quỹ đạo), Cosmic Void
  (tinh vân + thiên thạch), Abandoned Future (hành lang đổ nát + đèn nhấp nháy),
  Digital Dream (hình học trong suốt + bong bóng), Neon Frontier (skyline neon).
  Mỗi world tải lười (lazy) và dispose toàn bộ geometry/material khi rời — không leak.
- **Profile tích hợp**: panel kính bên phải (bottom-sheet trên mobile) với avatar
  holographic, link Zalo thật, nút Quay về Hub, chuyển thế giới ‹ ›, phím ESC/←/→.
- **Âm thanh**: ambient pad tự tạo bằng WebAudio (mỗi world một tông), whoosh khi
  qua portal — mặc định tắt, có nút bật/tắt + chỉnh âm lượng.
- **Hiệu năng**: giới hạn pixel-ratio, giảm hạt trên mobile, tạm dừng khi ẩn tab,
  hỗ trợ `prefers-reduced-motion`, fallback nền CSS khi WebGL không khả dụng.
- **Intro**: hiệu ứng mở đầu có nút Skip, chỉ chạy lần đầu trong phiên.

## Deploy

```bash
# GitHub
gh repo create liminal-multiverse --public --source=. --push

# Vercel (static, không cần build command)
vercel deploy --prod
```

ZIP bàn giao được tạo từ thư mục này (trừ `.git/` và `.vercel/`).
