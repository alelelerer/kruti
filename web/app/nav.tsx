"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Bike,LayoutGrid,ClipboardList,MapPinned,MessagesSquare,Plus} from "lucide-react";

const routes=[["/","Обзор",LayoutGrid],["/rentals","Аренды",ClipboardList],["/reference","Парк и тарифы",MapPinned],["/chat","Ассистент",MessagesSquare]] as const;
export default function Nav(){
  const path=usePathname();
  return <header><div className="shell">
    <Link href="/" className="brand"><Bike size={30}/><span>Крути<small className="role-label">Панель оператора</small></span></Link>
    <nav>{routes.map(([url,label,Icon])=><Link aria-current={(url==="/"?path===url:path.startsWith(url))?"page":undefined} key={url} href={url}><Icon size={17}/>{label}</Link>)}</nav>
    <Link className="btn accent" href="/rentals/new"><Plus size={18}/>Новая аренда</Link>
  </div></header>;
}
