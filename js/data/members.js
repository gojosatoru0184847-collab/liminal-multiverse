// ============================================================
// LIMINAL MULTIVERSE — Member & World configuration
// ------------------------------------------------------------
// NGUỒN DỮ LIỆU THẬT: index gốc (legacy/original-index.html)
// Chỉ gồm: họ tên, avatar, link Zalo. Chưa có role / skill /
// project trong dữ liệu gốc — để trống (null / []) để bổ sung
// sau, KHÔNG bịa thông tin. UI sẽ ẩn các mục trống.
//
// Thêm thành viên mới: thêm 1 object vào MEMBERS + 1 builder
// tương ứng trong js/engine/worlds.js (không sửa app/engine).
// ============================================================

export const TEAM = {
  name: 'LIMINAL TEAM',
  tagline: 'YOUR TEAM. YOUR UNIVERSE.',
  avatarTeam: 'avata.png',
  copyright: '© 2026 @ admin-Liminal',
};

export const WORLDS = {
  chrome: {
    id: 'chrome',
    index: '01',
    name: 'CHROME DIMENSION',
    accent: '#9fd8ff',
    accent2: '#e8eef7',
    fog: 0x07090d,
    bg: '#07090d',
    builder: 'buildChromeWorld',
    camera: 'orbit-slow',
    description:
      'Kiến trúc chrome phản chiếu, hành tinh và vòng quỹ đạo trong không gian bạc rộng lớn.',
  },
  cosmic: {
    id: 'cosmic',
    index: '02',
    name: 'COSMIC VOID',
    accent: '#6ee7d8',
    accent2: '#b79cff',
    fog: 0x05070f,
    bg: '#05070f',
    builder: 'buildCosmicWorld',
    camera: 'push-in',
    description:
      'Vùng vũ trụ sâu với tinh vân, hành tinh xoay và các thiên thạch trôi trong tĩnh lặng.',
  },
  abandoned: {
    id: 'abandoned',
    index: '03',
    name: 'ABANDONED FUTURE',
    accent: '#ffb454',
    accent2: '#9db8a4',
    fog: 0x0b0d0a,
    bg: '#0b0d0a',
    builder: 'buildAbandonedWorld',
    camera: 'corridor-flight',
    description:
      'Hành lang thành phố tương lai bỏ hoang, sương mù và ánh sáng xuyên qua công trình khổng lồ.',
  },
  dream: {
    id: 'dream',
    index: '04',
    name: 'DIGITAL DREAM',
    accent: '#ff9ed2',
    accent2: '#7df0ff',
    fog: 0x0a0a14,
    bg: '#0a0a14',
    builder: 'buildDreamWorld',
    camera: 'gentle-sway',
    description:
      'Thế giới siêu thực phi trọng lực với hình học trong suốt và vật thể trôi nổi biến đổi.',
  },
  neon: {
    id: 'neon',
    index: '05',
    name: 'NEON FRONTIER',
    accent: '#22e6ff',
    accent2: '#ff4fd8',
    fog: 0x060812,
    bg: '#060812',
    builder: 'buildNeonWorld',
    camera: 'city-flight',
    description:
      'Thành phố tương lai với đường ánh sáng chạy dọc kiến trúc và dòng chuyển động không ngừng.',
  },
  sunset: {
    id: 'sunset',
    index: '06',
    name: 'SUNSET REACH',
    accent: '#ff9e5e',
    accent2: '#ffd9a0',
    fog: 0x140d0b,
    bg: '#140d0b',
    builder: 'buildSunsetWorld',
    camera: 'lateral-drift',
    description:
      'Bờ hoàng hôn yên tĩnh: mặt trời lặn trên mặt nước, cầu vòm in bóng và ánh sáng ấm cuối ngày.',
  },
};

export const MEMBERS = [
  {
    id: 'hai-hau',
    username: 'Hải Hậu',
    displayName: 'Hải Hậu',
    avatar: 'avata1.png',
    role: null, // chưa có trong dữ liệu gốc
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0325077621', display: 'zalo.me' }],
    worldId: 'chrome',
  },
  {
    id: 'tran-duc',
    username: 'Trần Đức',
    displayName: 'Trần Đức',
    avatar: 'avata2.png',
    role: null,
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0584429837', display: 'zalo.me' }],
    worldId: 'cosmic',
  },
  {
    id: 'hoang-lam',
    username: 'Hoàng Lâm',
    displayName: 'Hoàng Lâm',
    avatar: 'avata3.png',
    role: null,
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0363194767', display: 'zalo.me' }],
    worldId: 'abandoned',
  },
  {
    id: 'minh-tri',
    username: 'Minh Trí',
    displayName: 'Minh Trí',
    avatar: 'avata4.png',
    role: null,
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0931248463', display: 'zalo.me' }],
    worldId: 'dream',
  },
  {
    id: 'anh-the',
    username: 'Anh Thế',
    displayName: 'Anh Thế',
    avatar: 'avata5.png',
    role: null,
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0392404724', display: 'zalo.me' }],
    worldId: 'neon',
  },
  {
    id: 'anh-dinh',
    username: 'Anh Định',
    displayName: 'Anh Định',
    avatar: 'avata6.jpg',
    role: null,
    description: null,
    skills: [],
    projects: [],
    socialLinks: [{ label: 'Zalo', url: 'https://zalo.me/0862937139', display: 'zalo.me' }],
    worldId: 'sunset',
  },
];

// Dự án thật: chưa có dữ liệu trong project gốc → rỗng.
// Khi có dữ liệu thật, thêm vào đây: {name, description, tech, image, url}
export const PROJECTS = [];
