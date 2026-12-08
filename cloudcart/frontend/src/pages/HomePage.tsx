import { ArrowDown, ArrowRight, Heart, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { productApi, getErrorMessage } from "../lib/api";
import { ApiResponse, Category, Product } from "../types";
import { ErrorMessage, Loading } from "../components/Feedback";
import { ProductCard } from "../components/ProductCard";

export function HomePage() {
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const search = params.get("search") || "";

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const [productResponse, categoryResponse] = await Promise.all([
        productApi.get<ApiResponse<Product[]>>("/api/products", { params: { search: search || undefined, category: selected || undefined, limit: 24 } }),
        productApi.get<ApiResponse<Category[]>>("/api/categories")
      ]);
      setProducts(productResponse.data.data);
      setCategories(categoryResponse.data.data);
    } catch (reason) { setError(getErrorMessage(reason)); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadProducts(); }, [search, selected]);
  function chooseCategory(slug: string) { setSelected(current => current === slug ? "" : slug); }

  return (
    <>
      <section className="page-wrap grid min-h-[530px] items-center gap-10 py-12 md:grid-cols-[1.05fr_.95fr] md:py-16">
        <div className="max-w-xl">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full bg-mint px-3 py-2 text-xs font-semibold tracking-wide text-forest"><Sparkles size={14} /> GOOD FINDS, BETTER FEELING</div>
          <h1 className="text-[clamp(3.2rem,7vw,6.2rem)] font-semibold leading-[.98] tracking-[-.07em] text-ink">Make room<br />for <span className="serif-accent">lovely.</span></h1>
          <p className="mt-6 max-w-md text-base leading-7 text-ink/60">The little things that make every day feel a bit more like yours. Thoughtfully picked, easy to love.</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="#shop" className="primary-button">Find your favorite <ArrowRight size={16} /></a>
            <span className="text-sm text-ink/50">Good things, delivered with care.</span>
          </div>
          <div className="mt-12 flex items-center gap-4 border-t border-ink/10 pt-5 text-xs text-ink/50"><Heart size={15} className="text-coral" /> Made for everyday living <span className="text-ink/20">/</span> Chosen with intention</div>
        </div>
        <div className="hero-art relative grid min-h-[360px] place-items-center overflow-hidden rounded-[2rem] md:min-h-[450px]">
          <div className="hero-orbit hero-orbit-one"></div><div className="hero-orbit hero-orbit-two"></div>
          <div className="hero-sun"></div>
          <div className="hero-product hero-product-one"><span>Daily ritual</span><strong>soft mornings</strong></div>
          <div className="hero-product hero-product-two"><span>Little joy</span><strong>just because</strong></div>
          <div className="hero-sticker"><span>the good<br />stuff</span><ArrowDown size={18} /></div>
          <div className="hero-caption">A collection of everyday<br />favorites, just for you.</div>
        </div>
      </section>
      <section id="shop" className="bg-white py-14 md:py-20">
        <div className="page-wrap">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
            <div><p className="eyebrow">THE CLOUDCART EDIT</p><h2 className="section-title">{search ? `Results for “${search}”` : "A few things we love"}</h2></div>
            <a href="#our-story" className="text-sm font-semibold text-forest hover:text-ink">A little about us <ArrowRight className="ml-1 inline" size={15} /></a>
          </div>
          {categories.length > 0 && <div className="mb-8 flex flex-wrap gap-2">
            <button onClick={() => chooseCategory("")} className={`category-pill ${!selected ? "category-pill-active" : ""}`}>Everything</button>
            {categories.map(category => <button key={category.id} onClick={() => chooseCategory(category.slug)} className={`category-pill ${selected === category.slug ? "category-pill-active" : ""}`}>{category.name}</button>)}
          </div>}
          {loading ? <Loading /> : error ? <ErrorMessage message={error} retry={() => void loadProducts()} /> : products.length === 0
            ? <div className="rounded-2xl bg-cream px-6 py-16 text-center"><h3 className="text-lg font-semibold">Nothing here just yet</h3><p className="mt-2 text-sm text-ink/55">Try another search or take a look at everything.</p><button className="mt-5 text-sm font-bold text-forest underline" onClick={() => { setParams({}); setSelected(""); }}>Show all products</button></div>
            : <div className="grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">{products.map((product, index) => <ProductCard key={product.id} product={product} index={index} />)}</div>}
        </div>
      </section>
      <section className="page-wrap py-14 md:py-20">
        <div className="rounded-[2rem] bg-mint px-7 py-10 md:flex md:items-center md:justify-between md:px-12 md:py-14">
          <div><p className="eyebrow">A THOUGHTFUL LITTLE PROMISE</p><h2 className="section-title max-w-xl">Fewer things. Better things. Yours.</h2><p className="mt-3 max-w-md text-sm leading-6 text-ink/60">We believe shopping can feel simple, personal, and genuinely good. That's the whole idea.</p></div>
          <Link to="/register" className="secondary-button mt-7 md:mt-0">Join the good list <ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}
