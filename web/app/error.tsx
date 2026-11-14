"use client";
export default function ErrorPage({reset}:{reset:()=>void}){
  return <section className="stack"><h2>Не удалось открыть страницу</h2><p>Проверьте соединение с сервером проката.</p><button className="btn" onClick={reset}>Повторить</button></section>;
}
