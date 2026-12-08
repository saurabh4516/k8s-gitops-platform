import { FormEvent, ReactNode, useState } from "react";
import { ArrowRight, Menu, Search, ShoppingBag, UserRound, X } from "lucide-react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export function Layout() {
  const { customer, signOut } = useAuth();
  const { count } = useCart();
  const [search, setSearch] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  function submitSearch(event: FormEvent) {
    event.preventDefault();
    navigate(`/?search=${encodeURIComponent(search.trim())}`);
    setMenuOpen(false);
  }
  return (
    <div className="min-h-screen">
      <div className="bg-ink px-4 py-2 text-center text-xs tracking-wide text-white">
        A little something good in every order <span className="mx-2 text-white/40">·</span> Complimentary shipping over $75
      </div>
      <header className="sticky top-0 z-30 border-b border-ink/5 bg-cream/95 backdrop-blur">
        <div className="page-wrap flex h-[76px] items-center justify-between gap-5">
          <button className="icon-button md:hidden" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <Link to="/" className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest text-white">c</span>
            cloudcart<span className="text-coral">.</span>
          </Link>
          <nav className="hidden items-center gap-8 md:flex">
            <NavLink to="/" className="nav-link">Shop</NavLink>
            <a href="/#our-story" className="nav-link">Our story</a>
            {customer && <NavLink to="/orders" className="nav-link">Orders</NavLink>}
          </nav>
          <form onSubmit={submitSearch} className="hidden w-full max-w-[270px] items-center gap-2 rounded-full bg-white px-4 py-2.5 md:flex">
            <Search size={16} className="text-ink/40" />
            <input aria-label="Search products" value={search} onChange={event => setSearch(event.target.value)} placeholder="Find your good thing..." className="w-full bg-transparent text-sm outline-none placeholder:text-ink/40" />
          </form>
          <div className="flex items-center gap-2">
            {customer ? (
              <div className="hidden items-center gap-3 md:flex">
                <Link to="/profile" className="nav-link">Hi, {customer.name.split(" ")[0]}</Link>
                <button onClick={signOut} className="text-sm text-ink/55 hover:text-ink">Sign out</button>
              </div>
            ) : (
              <Link to="/login" aria-label="Sign in" className="icon-button"><UserRound size={19} /></Link>
            )}
            <Link to="/cart" aria-label={`Shopping bag, ${count} items`} className="relative icon-button">
              <ShoppingBag size={19} />
              {count > 0 && <span className="absolute -right-1 -top-1 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-coral px-1 text-[10px] font-bold text-white">{count}</span>}
            </Link>
          </div>
        </div>
        {menuOpen && <div className="border-t border-ink/10 bg-cream px-5 py-4 md:hidden">
          <form onSubmit={submitSearch} className="mb-4 flex items-center gap-2 rounded-full bg-white px-4 py-3">
            <Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products" className="w-full bg-transparent text-sm outline-none" />
          </form>
          <div className="flex flex-col gap-4">
            <Link to="/" onClick={() => setMenuOpen(false)}>Shop</Link>
            {customer ? <><Link to="/profile" onClick={() => setMenuOpen(false)}>My profile</Link><Link to="/orders" onClick={() => setMenuOpen(false)}>Order history</Link><button className="text-left" onClick={() => { signOut(); setMenuOpen(false); }}>Sign out</button></> : <Link to="/login" onClick={() => setMenuOpen(false)}>Sign in</Link>}
          </div>
        </div>}
      </header>
      <main><Outlet /></main>
      <footer id="our-story" className="mt-20 bg-ink px-5 py-12 text-white">
        <div className="page-wrap grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
          <div><Link to="/" className="text-xl font-extrabold">cloudcart<span className="text-coral">.</span></Link><p className="mt-3 max-w-md text-sm leading-6 text-white/65">Thoughtfully chosen everyday things, from makers who care. Good goods, a little less guesswork.</p></div>
          <div className="text-sm text-white/60">Made for everyday living <ArrowRight className="ml-1 inline" size={15} /></div>
        </div>
      </footer>
    </div>
  );
}

export function PageContainer({ children }: { children: ReactNode }) {
  return <div className="page-wrap py-10 md:py-14">{children}</div>;
}
