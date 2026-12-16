import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router";
import "./styles.css";
import { Limits } from "./pages/Limits";
import { Merchant } from "./pages/Merchant";
import { Portal } from "./pages/Portal";
import { Subscribe } from "./pages/Subscribe";
import { Shell } from "./ui/Shell";
import { setWallet, type Wallet } from "./lib/wallet";

// Development and end-to-end builds only: lets a test hand the app a wallet. It carries no key; the test's wallet
// signs outside the page. Production builds drop this branch.
if (import.meta.env.DEV || import.meta.env.MODE === "e2e") {
  const w = window as unknown as { __standingSetWallet: (w: Wallet) => void; __standingTestWallet?: Wallet };
  w.__standingSetWallet = setWallet;
  if (w.__standingTestWallet) setWallet(w.__standingTestWallet);
}

const router = createBrowserRouter(
  [
    {
      element: <Shell />,
      children: [
        { index: true, element: <Navigate to="/subscribe/1" replace /> },
        { path: "subscribe/:planId", element: <Subscribe /> },
        { path: "merchant", element: <Merchant /> },
        { path: "me", element: <Portal /> },
        { path: "limits", element: <Limits /> },
        { path: "*", element: <Navigate to="/subscribe/1" replace /> },
      ],
    },
  ],
  { basename: "/app" },
);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
