"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  ReactNode,
  useCallback,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import { toProductRow, type CatalogProduct } from "@/lib/publicCatalog";
import { supabase } from "@/lib/supabaseClient";
import { smmLineTotal, smmTarget } from "@/lib/smmPricing";
import type { TargetCheck } from "@/lib/digitalTargets";
import type { ProductRow } from "@/lib/types";

export interface CartItem {
  productId: string;
  name: string;
  unitCount: number;
  price: number;
  quantity: number;
  target_data?: string | null;
  targetCheck?: TargetCheck;
  description?: string;
  productType: string; // Tambahkan ini untuk tracking tipe produk di cart
}

export function cartItemTotal(item: Pick<CartItem, "productType" | "price" | "quantity">) {
  return item.productType === "smm" ? smmLineTotal(item.price, item.quantity) : item.price * item.quantity;
}

export function cartLineKey(item: Pick<CartItem, "productId" | "target_data">) {
  return item.target_data ? JSON.stringify([item.productId, item.target_data]) : item.productId;
}

interface CartContextType {
  cart: CartItem[];
  stockAvailable: number | null;
  totalItems: number;
  totalUnitsInCart: number;
  totalPrice: number;
  addToCart: (product: ProductRow) => boolean;
  buyNow: (product: ProductRow) => boolean;
  catalog: CatalogProduct[] | null;
  catalogError: boolean;
  refreshCatalog: () => Promise<void>;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  lastAdded: CartItem | null;
  updateQuantity: (productId: string, newQuantity: number) => boolean;
  replaceTarget: (lineKey: string, target: TargetCheck) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  isCartLoading: boolean;
  refreshStock: () => Promise<void>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

const CART_STORAGE_KEY = "ds_cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const admin = usePathname().startsWith("/admin");
  const [catalog, setCatalog] = useState<CatalogProduct[] | null>(null);
  const [catalogError, setCatalogError] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState<CartItem | null>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [stockAvailable, setStockAvailable] = useState<number | null>(null);
  const [isCartLoading, setIsCartLoading] = useState(true);

  const pendingRequest = useRef<AbortController | null>(null);
  const refreshCatalog = useCallback(async () => {
    pendingRequest.current?.abort();
    const controller = new AbortController();
    pendingRequest.current = controller;
    try {
      const response = await fetch("/api/products", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("Katalog belum bisa dimuat");
      const products = await response.json();
      if (controller.signal.aborted) return;
      setCatalog(products);
      setCatalogError(false);
    } catch {
      if (!controller.signal.aborted) setCatalogError(true);
    }
  }, []);

  useEffect(() => {
    if (admin) return;
    function refreshVisible() {
      if (document.visibilityState === "visible") void refreshCatalog();
    }
    refreshVisible();
    const timer = setInterval(refreshVisible, 5000);
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("istore-catalog") : null;
    channel?.addEventListener("message", refreshVisible);
    const realtime = supabase.channel("storefront-catalog-revision")
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "store_catalog_revision" }, refreshVisible)
      .subscribe();
    document.addEventListener("visibilitychange", refreshVisible);
    return () => {
      clearInterval(timer);
      pendingRequest.current?.abort();
      channel?.close();
      void supabase.removeChannel(realtime);
      document.removeEventListener("visibilitychange", refreshVisible);
    };
  }, [admin, refreshCatalog]);

  useEffect(() => {
    if (!catalog || isCartLoading) return;
    const prices = new Map(catalog.map(product => [product.id, product.price]));
    setCart(items => items.some(item => prices.has(item.productId) && prices.get(item.productId) !== item.price)
      ? items.map(item => ({ ...item, price: prices.get(item.productId) ?? item.price }))
      : items);
  }, [catalog, isCartLoading]);

  // Function untuk load stock dari Supabase (Hanya relevan untuk akun Gmail)
  const loadStock = useCallback(async () => {
    try {
      const response = await fetch("/api/products/stock");
      if (!response.ok) return;
      const { count } = await response.json();
      setStockAvailable(count);
    } catch (error) {
      console.error("Failed to load stock:", error);
    }
  }, []);

  // Load stock saat pertama kali mount dan set interval
  useEffect(() => {
    loadStock();
    const interval = setInterval(loadStock, 30000); // Refresh setiap 30 detik
    return () => clearInterval(interval);
  }, [loadStock]);

  // Load cart dari localStorage saat pertama kali mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsedCart = JSON.parse(raw) as CartItem[];
        setCart(parsedCart);
      }
    } catch (e) {
      console.warn("Gagal parse cart dari localStorage", e);
    } finally {
      setIsCartLoading(false);
    }
  }, []);

  // Simpan cart ke localStorage setiap kali cart berubah
  useEffect(() => {
    if (isCartLoading) return;
    if (typeof window === "undefined") return;
    
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (e) {
      console.warn("Gagal simpan cart ke localStorage", e);
    }
  }, [cart, isCartLoading]);

  // Hitung total units di cart (Hanya menghitung unit untuk produk tipe GMAIL)
  const totalUnitsInCart = useMemo(
    () => cart.reduce((sum, item) => {
      // Hanya produk gmail yang memakan stok akun
      if (item.productType === 'gmail') {
        return sum + item.unitCount * item.quantity;
      }
      return sum;
    }, 0),
    [cart]
  );

  // Hitung total items di cart
  const totalItems = useMemo(
    () => cart.reduce((sum, item) => sum + (item.productType === "smm" ? 1 : item.quantity), 0),
    [cart]
  );

  // Hitung total harga
  const totalPrice = useMemo(
    () => cart.reduce((sum, item) => sum + cartItemTotal(item), 0),
    [cart]
  );

  const addToCart = useCallback((requested: ProductRow): boolean => {
    const current = catalog?.find(product => product.id === requested.id);
    if (catalog && !current) return false;
    const product = current ? toProductRow(current, requested.target_data ?? undefined) : requested;
    const smmQuantity = requested.smmQuantity ?? 0;
    const smm = current?.smm;
    if (product.product_type === "smm" && (!smm || !smmTarget(product.target_data, smm.domain) ||
        !Number.isSafeInteger(smmQuantity) || smmQuantity < smm.min || smmQuantity > smm.max)) return false;
    const item: CartItem = {
      productId: product.id,
      name: product.name,
      target_data: product.target_data,
      targetCheck: requested.targetCheck,
      description: product.description,
      unitCount: product.unit_count,
      price: product.price,
      quantity: product.product_type === "smm" ? smmQuantity : 1,
      productType: product.product_type,
    };
    const key = cartLineKey(item);
    if (product.product_type === "gmail" && stockAvailable !== null &&
        totalUnitsInCart + product.unit_count > stockAvailable) return false;

    setCart(items => items.some(line => cartLineKey(line) === key)
      ? items.map(line => cartLineKey(line) === key
        ? { ...line, targetCheck: item.targetCheck, price: item.price, quantity: ["ppob", "smm"].includes(item.productType) ? item.quantity : line.quantity + 1 }
        : line)
      : [...items, item]);
    setLastAdded(item);
    setCartOpen(true);
    return true;
  }, [catalog, totalUnitsInCart, stockAvailable]);

  // Update quantity produk di cart
  const updateQuantity = useCallback((
    productId: string,
    newQuantity: number
  ): boolean => {
    if (newQuantity <= 0) {
      removeFromCart(productId);
      return true;
    }

    const item = cart.find((c) => cartLineKey(c) === productId);
    if (!item || item.productType === "smm" || (item.productType === "ppob" && newQuantity > 1)) return false;

    // Cek limitasi stok hanya jika item adalah gmail
    if (item.productType === 'gmail') {
      const unitsInCartExcludingThis = totalUnitsInCart - (item.unitCount * item.quantity);
      const newTotalUnits = unitsInCartExcludingThis + (item.unitCount * newQuantity);

      if (stockAvailable !== null && newTotalUnits > stockAvailable) {
        return false;
      }
    }

    setCart((prev) =>
      prev.map((c) =>
        cartLineKey(c) === productId ? { ...c, quantity: newQuantity } : c
      )
    );
    return true;
  }, [cart, totalUnitsInCart, stockAvailable]);

  const replaceTarget = useCallback((lineKey: string, target: TargetCheck) => {
    setCart(items => {
      const previous = items.find(item => cartLineKey(item) === lineKey);
      if (!previous) return items;
      const updated = { ...previous, target_data: target.destination, targetCheck: target };
      const updatedKey = cartLineKey(updated);
      return items.filter(item => cartLineKey(item) === lineKey || cartLineKey(item) !== updatedKey)
        .map(item => cartLineKey(item) === lineKey ? updated : item);
    });
  }, []);

  // Hapus produk dari cart
  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((c) => cartLineKey(c) !== productId));
  }, []);

  // Clear semua cart
  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  // Manual refresh stock (untuk dipanggil setelah checkout, dll)
  const refreshStock = useCallback(async () => {
    await loadStock();
  }, [loadStock]);

  return (
    <CartContext.Provider
      value={{
        cart,
        stockAvailable,
        totalItems,
        totalUnitsInCart,
        totalPrice,
        addToCart,
        buyNow: addToCart,
        catalog,
        catalogError,
        refreshCatalog,
        cartOpen,
        setCartOpen,
        lastAdded,
        updateQuantity,
        removeFromCart,
        replaceTarget,
        clearCart,
        isCartLoading,
        refreshStock,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}