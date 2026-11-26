// 부하 테스트: k6 run -e BASE=https://<앱주소> deploy/k6_load.js
import http from "k6/http";
import { check, sleep } from "k6";
export const options = { vus: 20, duration: "1m", thresholds: { http_req_duration: ["p(95)<3000"], http_req_failed: ["rate<0.01"] } };
const B = __ENV.BASE;
export default function () {
  check(http.get(`${B}/healthz`), { ok: (r) => r.status === 200 });
  const s = http.post(`${B}/api/scam/start`, JSON.stringify({ alias: `k6-${__VU}` }), { headers: { "Content-Type": "application/json" } });
  const sid = s.json("session_id");
  check(http.get(`${B}/api/scam/turn?session_id=${sid}&choice=-1`), { line: (r) => r.body.includes("final") });
  sleep(1);
}
