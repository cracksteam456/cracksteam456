# Animated GitHub profile — customize & publish

Bộ khung này dựng README cá nhân GitHub từ các **thẻ SVG động** theo hướng dẫn "GitHub profile tự dựng lên từ những ô vuông". Không có JavaScript trong README; mọi chuyển động là CSS keyframes nằm trong SVG. Hiện tại: **13 thẻ = 26 file SVG** (header, about, stack, stats, languages, streak, projects-heading, 4 project, 1 link, footer), dùng dữ liệu thật của `cracksteam456` (fetch bằng token `gh` ngày 2026-12-21: 15 commits, 18 contributions, 3 public repos, 6 languages), avatar GitHub thật và 4 project thật (3 repo public + repo profile này). Nếu chưa có `profile/data/github.json`, render tự dùng sample data và gắn nhãn `Sample data` trên Stats / Languages / Streak.

## 1. Sửa thông tin của bạn

Chỉ sửa `profile/config.json`:

| Trường | Ý nghĩa |
|---|---|
| `username` | GitHub username: `cracksteam456` |
| `name` | Tên ngắn hiển thị trên header, tối đa 8 ký tự A–Z/0–9 (pixel font 5×7) |
| `role`, `location` | Dòng giới thiệu + nơi ở dưới tên |
| `avatar` | Đường dẫn ảnh; mặc định `profile/assets/avatar.jpg` |
| `about` | Mảng commit, **mới nhất trước**. Mỗi mục `{ "message", "date" }`; dòng đầu tự có `(HEAD -> main)` |
| `stack` | Tối đa 16 tool; tên trùng title/slug của simple-icons sẽ có logo, tên lạ sẽ có ô chữ cái |
| `projects` | Tối đa 4 project: `name`, `url`, `description`, `language`, `tags` (tối đa 3) |
| `links` | Hiện chỉ có `github` (các link khác không có trong profile GitHub). Thêm `instagram`, `linkedin`, `email` (email dùng `mailto:`) vào đây nếu bạn muốn thêm nút. |

Ảnh đại diện: `profile/assets/avatar.jpg` hiện là avatar GitHub thật (tải từ `avatars.githubusercontent.com`). Nếu muốn header là ảnh mặt, thay bằng ảnh của bạn — **mặt rõ, nền sáng/trơn, crop vuông**; script tự cắt vuông ở giữa rồi co thành lưới 40×40 ô. `avatar-placeholder.jpg` là ảnh minh hoạ do `node profile/make-sample-avatar.mjs` sinh ra (không phải người thật), giữ lại làm backup.

Sau khi sửa:

```powershell
cd E:\Dev\projects\dsh-test\github-profile
npm run render
npm run check
```

## 2. Xem preview local

```powershell
npm run preview
# http://127.0.0.1:4173/preview/   (Ctrl+C để dừng)
```

Preview mở hai cột light/dark ở đúng chiều rộng README GitHub (~848 px). Mỗi thẻ chạy vòng ~12 giây: dựng → giữ → xoá → dựng lại; `prefers-reduced-motion` hiển thị thẻ hoàn chỉnh, không chuyển động.

## 3. Lấy số liệu GitHub thật

`profile/fetch.mjs` gọi GitHub GraphQL API bằng biến môi trường `GITHUB_TOKEN`. **Không ghi token vào bất kỳ file nào.**

```powershell
# Chỉ đặt trong phiên PowerShell hiện tại; thay bằng token của bạn
$env:GITHUB_TOKEN = '<your_github_token>'
npm run fetch
npm run render
npm run check
```

- Token cổ điển (classic PAT) chỉ cần scope `read:user` (đọc profile + contribution calendar công khai). Token mịn (fine-grained) cần quyền đọc profile/contributions tương ứng.
- Không có token: lệnh in thông báo và thoát 0, giữ nguyên `profile/data/github.json` cũ (nếu có) hoặc dùng sample data.
- `profile/data/` nằm trong `.gitignore`; không commit số liệu thô. Trên GitHub Actions, workflow tự chạy fetch bằng `secrets.GITHUB_TOKEN`.
- Muốn thử nhanh không gọi mạng: `node profile/fetch.mjs --dry-run`.
- Lưu ý: token `gh` (OAuth của bạn) có thể thấy cả đóng góp private, nên Streak/Languages render local có thể lệch nhẹ so với public calendar; workflow dùng installation token chỉ thấy dữ liệu public. Bản do Actions commit (`634898a` trở đi) là bản chuẩn trên profile. Sau khi đã có commit đó, sửa `profile/config.json` rồi push là Actions tự fetch/render lại; không cần render local trước (nếu render local, hãy fetch lại và chấp nhận lệch nhỏ, hoặc để Actions ghi đè).

## 4. Git & GitHub

- Repo: **https://github.com/cracksteam456/cracksteam456** (public, đúng tên username nên GitHub hiển thị README lên trang cá nhân).
- Remote local: `origin` → `https://github.com/cracksteam456/cracksteam456.git`, nhánh `main`.
- Đã push lần đầu lúc 2026-12-21 (commit `New profile README`).
- Workflow **Profile cards** tự chạy sau khi push; theo dõi ở tab **Actions** của repo. Nếu workflow không push được: **Settings → Actions → General → Workflow permissions → Read and write permissions**.
- Từ giờ, vì Actions có thể tự thêm commit cập nhật thẻ, trước khi sửa hãy chạy `git pull --rebase origin main`, rồi mới sửa `profile/config.json` → `npm run render` → commit → push. Nếu push bị từ chối vì remote có commit mới: `git pull --rebase origin main` rồi push lại.
- Workflow chạy `fetch → render → check` mỗi ngày lúc 02:17 UTC, khi push thay đổi trong `profile/` (trừ `profile/cards/`) và khi bấm tay. Nó chỉ commit khi `profile/cards/` hoặc `README.md` thay đổi, dùng built-in `GITHUB_TOKEN` với `permissions: contents: write`.

## 5. Cấu trúc & lệnh

```text
profile/config.json          thông tin của bạn — file duy nhất cần sửa
profile/fetch.mjs            GitHub GraphQL → profile/data/github.json
profile/render.mjs           vẽ 32 SVG vào profile/cards/, ghi README.md + preview/index.html
profile/check.mjs            kiểm tra XML, font nhúng, keyframes, tham chiếu README/preview
profile/lib/core.mjs         theme tokens, thang màu, helpers
profile/lib/cards.mjs        9 loại thẻ (header, about, stack, stats, languages, streak, projects, links, footer)
profile/lib/data.mjs         sample data + tính streak/languages
profile/lib/avatar.mjs       ảnh → lưới 40×40
profile/assets/              avatar.jpg, JetBrainsMono-Regular.ttf + OFL
profile/cards/               đầu ra: 32 SVG
preview/                     preview local
.github/workflows/profile-cards.yml
README.md                    đầu ra cho GitHub profile
```

Lệnh npm: `npm run fetch`, `npm run render`, `npm run check`, `npm run preview`.

## 6. Ghi chú thiết kế

- Bảng màu light/dark lấy đúng spec: nền `#FBF3EC` / `#140A0B`, viền `#EAD3CC` / `#2E1A1C`, chữ `#1E0B0C` / `#FBF3EC`, phụ `#7A5E5A` / `#A98F8B`; 5 mức ô vuông từ rỗng tới đầy như hướng dẫn.
- Mỗi SVG nhúng **JetBrains Mono woff2 đã subset** đúng các ký tự thẻ đó dùng, base64.
- Ảnh được ánh xạ theo độ tối: nền sáng thành ô rỗng, pixel tối thành một trong 7 sắc accent; dark mode đảo thang để mặt vẫn đọc được.
- Logo: `simple-icons`; logo không có trong bộ (LinkedIn, Email) được vẽ nét đơn giản bằng tay.
- Số liệu không bao giờ bị bịa: không fetch được thì dùng sample + nhãn `Sample data`.
- Ảnh trong README: full-width `width="100%"`, cặp Stats/Languages và Projects `width="49%"`, link buttons `width="23%"`; mỗi ảnh có `alt`.
- Workflow dùng Node 22; local đang chạy Node 26. Không có build step.
