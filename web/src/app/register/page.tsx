import type { Metadata } from "next";
import { PublicNav } from "../../components/PublicNav";
import { RegisterForm } from "../../components/RegisterForm";

export const metadata: Metadata = {
  title: "登錄媒合資料",
  description: "預先填寫會員媒合資料，送出後待主辦核准",
};

export default function RegisterPage() {
  return (
    <main className="app-container">
      <header className="topbar">
        <div>
          <p className="eyebrow brand-mark">BNI</p>
          <h1 className="heading heading-xl">登錄媒合資料</h1>
          <p className="lead lead-sm sub">訪客專用，不必登入。</p>
        </div>
        <PublicNav current="register" />
      </header>
      <RegisterForm />
    </main>
  );
}
