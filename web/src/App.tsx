import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import Home from "@/pages/Home";

// 첫 화면(홈)만 바로 싣고, 나머지 탭은 누를 때 불러온다 → 첫 화면이 빨리 뜬다
const Hub = lazy(() => import("@/pages/Hub"));
const Assistant = lazy(() => import("@/pages/Assistant"));
const Me = lazy(() => import("@/pages/Me"));
const ScamList = lazy(() => import("@/pages/scam/ScamList"));
const ScamPlay = lazy(() => import("@/pages/scam/ScamPlay"));
const SmishQuiz = lazy(() => import("@/pages/smish/SmishQuiz"));
const PromisePage = lazy(() => import("@/pages/Promise"));
const BankPractice = lazy(() => import("@/pages/bank/BankPractice"));
const KioskMode = lazy(() => import("@/pages/kiosk/KioskMode"));
const CafeKiosk = lazy(() => import("@/pages/kiosk/CafeKiosk"));
const HospitalKiosk = lazy(() => import("@/pages/kiosk/HospitalKiosk"));
const Classroom = lazy(() => import("@/pages/learn/Classroom"));
const Course = lazy(() => import("@/pages/learn/Course"));
const LessonView = lazy(() => import("@/pages/learn/LessonView"));
const Certificate = lazy(() => import("@/pages/learn/Certificate"));
const TvList = lazy(() => import("@/pages/tv/TvList"));
const TvPlay = lazy(() => import("@/pages/tv/TvPlay"));
const PetPage = lazy(() => import("@/pages/pet/Pet"));
const PetPick = lazy(() => import("@/pages/pet/PetPick"));
const WalkPage = lazy(() => import("@/pages/pet/Walk"));
const SosPage = lazy(() => import("@/pages/sos/Sos"));
const TaxiPage = lazy(() => import("@/pages/taxi/Taxi"));
const Chat = lazy(() => import("@/pages/assistant/Chat"));
const MyApps = lazy(() => import("@/pages/assistant/MyApps"));
const Info = lazy(() => import("@/pages/life/Info"));
const Guard = lazy(() => import("@/pages/life/Guard"));
const Move = lazy(() => import("@/pages/life/Move"));
const CookPage = lazy(() => import("@/pages/life/Cook"));
const HealthPage = lazy(() => import("@/pages/life/Health"));
const Benefit = lazy(() => import("@/pages/life/Benefit"));
const Brag = lazy(() => import("@/pages/life/Brag"));
const Wait = () => <div className="grid min-h-[40vh] place-items-center"><img src="/static/icons/mascot_think.png" alt="불러오는 중" className="size-20 animate-bounce" /></div>;

export default function App() {
  return (
    <BrowserRouter basename="/new">
      <Suspense fallback={<Wait />}>
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Home />} />
            <Route path="practice" element={<Hub kind="practice" />} />
            <Route path="learn" element={<Hub kind="learn" />} />
            <Route path="assistant" element={<Assistant />} />
            <Route path="me" element={<Me />} />
            <Route path="scam" element={<ScamList />} />
            <Route path="scam/play" element={<ScamPlay />} />
            <Route path="smish" element={<SmishQuiz />} />
            <Route path="promise" element={<PromisePage />} />
            <Route path="bank" element={<BankPractice />} />
            <Route path="kiosk" element={<KioskMode />} />
            <Route path="kiosk/play" element={<CafeKiosk />} />
            <Route path="hospital" element={<HospitalKiosk />} />
            <Route path="classroom" element={<Classroom />} />
            <Route path="classroom/:cid" element={<Course />} />
            <Route path="classroom/:cid/cert" element={<Certificate />} />
            <Route path="classroom/:cid/:lid" element={<LessonView />} />
            <Route path="tv" element={<TvList />} />
            <Route path="tv/:id" element={<TvPlay />} />
            <Route path="pet" element={<PetPage />} />
            <Route path="pet/pick" element={<PetPick />} />
            <Route path="walk" element={<WalkPage />} />
            <Route path="sos" element={<SosPage />} />
            <Route path="sos/:kind" element={<SosPage />} />
            <Route path="taxi" element={<TaxiPage />} />
            <Route path="assistant/chat" element={<Chat mode="auto" />} />
            <Route path="assistant/apps" element={<MyApps />} />
            <Route path="talk" element={<Chat key="talk" mode="companion" />} />
            <Route path="info" element={<Info />} />
            <Route path="guard" element={<Guard />} />
            <Route path="move" element={<Move />} />
            <Route path="cook" element={<CookPage />} />
            <Route path="cook/:id" element={<CookPage />} />
            <Route path="health" element={<HealthPage />} />
            <Route path="benefit" element={<Benefit />} />
            <Route path="brag" element={<Brag />} />
            <Route path="*" element={<Home />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
