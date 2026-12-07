import { Link } from "react-router-dom";
import { MapPin, MessageCircle, Phone } from "lucide-react";

const PHONE = "+254114100019";

export default function Footer() {
  return (
    <footer className="mt-16 border-t border-border bg-[#0e2033] text-white">
      <div className="mx-auto grid max-w-[1440px] gap-9 px-4 py-10 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr] lg:px-8">
        <div>
          <p className="text-lg font-bold">Dawa Coffee Machines</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-slate-300">Commercial coffee machines, spare parts and business equipment for cafés, restaurants and workplaces in Kenya.</p>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Explore</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li><Link to="/products" className="hover:text-white">All products</Link></li>
            <li><Link to="/about" className="hover:text-white">About Dawa</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-200">Talk to our team</h2>
          <div className="mt-3 space-y-2 text-sm text-slate-300">
            <a href={`tel:${PHONE}`} className="flex items-center gap-2 hover:text-white"><Phone className="h-4 w-4" />+254 114 100 019</a>
            <a href={`https://wa.me/${PHONE.replace("+", "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white"><MessageCircle className="h-4 w-4" />WhatsApp enquiries</a>
            <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0" /><span>Eastleigh, Nairobi, Kenya</span></p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-slate-400">© {new Date().getFullYear()} Dawa Coffee Machines and Accessories</div>
    </footer>
  );
}
