import "./globals.css";
import Nav from "./nav";
export const metadata={title:"Крути · Прокат",description:"Панель оператора городского проката"};
export const dynamic="force-dynamic";
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="ru"><body><Nav/><main>{children}</main></body></html>;
}
