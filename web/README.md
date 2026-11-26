# 꿈결 안심 마을 — 새 화면(React)
- 개발: `npm install` → `npm run dev` (http://localhost:5173/new/, 서버 8000 필요)
- 빌드: `npm run build` → `../static/new` (서버가 /new 로 내보냄)
- 구조: `src/components`(AppShell·탭·카드·목록), `src/pages`(홈·연습/배우기 Hub·AI 비서·내 정보), `src/data/menu.ts`(모든 기능 목록 한 곳), `src/lib`(store·음성·기존 화면 연결)
- 원칙: 본문 19px 이상, 누르는 곳 44px(주요 버튼 56px) 이상, 대비 4.5:1, 움직임 줄이기 존중. 자세한 결정은 sdd/01_planning/03_architecture/ADR-007-react-frontend.md
