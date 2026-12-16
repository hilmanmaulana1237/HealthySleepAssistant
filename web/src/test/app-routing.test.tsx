import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  rootRouteId,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/AppShell";
import { GuidedTour, TOUR_DONE_KEY } from "@/components/GuidedTour";
import {
  SPLASH_INACTIVITY_MS,
  SPLASH_LAST_ACTIVE_KEY,
  shouldShowSplash,
} from "@/components/SplashScreen";
import { routeTree } from "@/routeTree.gen";
import { CekTidurPage } from "@/routes/cek-tidur";
import { ChatPage } from "@/routes/chat";
import { EdukasiDetailPage } from "@/routes/edukasi/$slug";
import { EdukasiIndexPage } from "@/routes/edukasi/index";
import { Beranda } from "@/routes/index";
import { SumberPage } from "@/routes/sumber";

function createUiTestRouter(initialUrl = "/") {
  localStorage.setItem(TOUR_DONE_KEY, "1");
  localStorage.setItem(SPLASH_LAST_ACTIVE_KEY, String(Date.now()));
  const queryClient = new QueryClient();
  const rootRoute = createRootRoute({
    component: () => (
      <AppShell>
        <Outlet />
      </AppShell>
    ),
  });
  const indexRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: Beranda,
  });
  const edukasiRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/edukasi",
    component: EdukasiIndexPage,
  });
  const edukasiDetailRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/edukasi/$slug",
    component: () => <EdukasiDetailPage overrideSlug="tahapan-tidur" />,
  });
  const cekTidurRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/cek-tidur",
    component: CekTidurPage,
  });
  const chatRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/chat",
    component: () => <ChatPage />,
  });
  const sumberRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/sumber",
    component: SumberPage,
  });

  const router = createRouter({
    routeTree: rootRoute.addChildren([
      indexRoute,
      edukasiRoute,
      edukasiDetailRoute,
      cekTidurRoute,
      chatRoute,
      sumberRoute,
    ]),
    history: createMemoryHistory({ initialEntries: [initialUrl] }),
    context: { queryClient },
  });
  return { queryClient, router };
}

describe("HealthySleep routing", () => {
  it.each([
    "/",
    "/edukasi",
    "/edukasi/tahapan-tidur",
    "/cek-tidur",
    "/chat",
    "/sumber",
    "/api/chat",
  ])("matches route %s instead of not found", (path) => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes(path);
    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});

describe("SplashScreen and GuidedTour", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("shows splash on first entry or after 20 minutes of inactivity, not before", () => {
    const now = 1_700_000_000_000;
    expect(shouldShowSplash(null, now)).toBe(true);
    expect(shouldShowSplash(String(now - (SPLASH_INACTIVITY_MS - 1000)), now)).toBe(false);
    expect(shouldShowSplash(String(now - SPLASH_INACTIVITY_MS), now)).toBe(true);
    expect(shouldShowSplash(String(now - 5000), now, true)).toBe(true);
  });

  it("requires trying each highlighted component before advancing across all 4 tour steps", async () => {
    localStorage.removeItem(TOUR_DONE_KEY);
    const rootRoute = createRootRoute({
      component: () => (
        <>
          <GuidedTour enabled={true} />
          <Outlet />
        </>
      ),
    });

    const stepRoutes = [
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/",
        component: () => (
          <div data-tour="home-age">
            <button type="button">Dewasa</button>
          </div>
        ),
      }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/edukasi",
        component: () => (
          <div data-tour="edukasi-filter">
            <button type="button">Dasar Tidur</button>
          </div>
        ),
      }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/cek-tidur",
        component: () => (
          <div data-tour="sleep-calc">
            <button type="button">Remaja</button>
          </div>
        ),
      }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: "/chat",
        component: () => (
          <div data-tour="chat-input">
            <input aria-label="Pertanyaan" />
          </div>
        ),
      }),
    ];

    const router = createRouter({
      routeTree: rootRoute.addChildren(stepRoutes),
      history: createMemoryHistory({ initialEntries: ["/"] }),
      context: { queryClient: new QueryClient() },
    });

    render(<RouterProvider router={router} />);

    expect(await screen.findByText(/Tur Fitur \(1\/4\)/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Coba Dulu/i })).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: /Dewasa/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Lanjut: Edukasi/i }));

    expect(await screen.findByText(/Tur Fitur \(2\/4\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Dasar Tidur/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Lanjut: Cek Tidur/i }));

    expect(await screen.findByText(/Tur Fitur \(3\/4\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Remaja/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Lanjut: Tanya AI/i }));

    expect(await screen.findByText(/Tur Fitur \(4\/4\)/)).toBeInTheDocument();
    fireEvent.input(screen.getByLabelText("Pertanyaan"), { target: { value: "Apa itu REM?" } });
    fireEvent.click(await screen.findByRole("button", { name: /Selesai & Mulai/i }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(localStorage.getItem(TOUR_DONE_KEY)).toBe("1");
    });
  });
});

describe("HealthySleep UI flows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    sessionStorage.clear();
  });

  it("renders Beranda with age selector, single primary CTA to Tanya AI, and quick cards", async () => {
    const { router, queryClient } = createUiTestRouter("/");
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("HealthySleep Assistant")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Buka Tanya AI/i })).toHaveAttribute("href", "/chat");
    expect(screen.getByRole("button", { name: /Panduan/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Remaja$/i }));
    expect(screen.getByText("Sekitar 9 jam / malam")).toBeInTheDocument();
  });

  it("renders Edukasi and Cek Tidur educational tools cleanly", async () => {
    const { router, queryClient } = createUiTestRouter("/edukasi");
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Mitos vs Fakta Tidur")).toBeInTheDocument();
    expect(screen.getByText(/Tahapan Tidur: Non-REM & REM/i)).toBeInTheDocument();

    await router.navigate({ to: "/cek-tidur" });
    expect(await screen.findByText("Estimasi Jam Mulai Tidur")).toBeInTheDocument();
  });

  it("renders Sumber with NIH 2011 metadata and canonical PDF link", async () => {
    const { router, queryClient } = createUiTestRouter("/sumber");
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Your Guide to Healthy Sleep")).toBeInTheDocument();
    const pdfLink = screen.getByRole("link", { name: /Buka PDF Lengkap/i });
    expect(pdfLink).toHaveAttribute("href", "/sources/healthy_sleep.pdf");
    expect(screen.getByText(/PDF hlm\. 7 = buku hlm\. 1/i)).toBeInTheDocument();
  });

  it("handles quick question, verified citation link, retry without duplication, and reset during loading", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req-err",
            error: {
              code: "TIMEOUT",
              message: "Waktu tunggu habis.",
              retryable: true,
            },
          }),
          { status: 504, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            requestId: "req-ok",
            mode: "mock",
            outcome: "answered",
            blocks: [
              {
                text: "Insomnia adalah kesulitan mulai atau mempertahankan tidur.",
                sourceIds: ["nih-healthy-sleep-2011:p041:c01"],
              },
            ],
            sources: [
              {
                id: "nih-healthy-sleep-2011:p041:c01",
                title: "Your Guide to Healthy Sleep",
                pdfPage: 41,
                printedPage: 35,
                section: "Insomnia",
                excerpt: "Insomnia is trouble falling asleep or staying asleep.",
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    vi.stubGlobal("fetch", fetchMock);

    const { router, queryClient } = createUiTestRouter("/chat");
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const quickBtn = await screen.findByRole("button", { name: /Apa itu insomnia\?/i });
    fireEvent.click(quickBtn);

    expect(await screen.findByRole("alert")).toHaveTextContent("Waktu tunggu habis.");
    expect(screen.getAllByText("Apa itu insomnia?")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: /Coba lagi/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Insomnia adalah kesulitan mulai atau mempertahankan tidur."),
      ).toBeInTheDocument();
    });

    expect(screen.getAllByText("Apa itu insomnia?")).toHaveLength(1);
    const citationLink = screen.getByRole("link", { name: /PDF hlm\. 41 · buku hlm\. 35/i });
    expect(citationLink).toHaveAttribute("href", "/sources/healthy_sleep.pdf#page=41");
    expect(screen.getAllByText(/Mode demo/i).length).toBeGreaterThanOrEqual(1);

    // Ensure no chat history keys are stored persistently
    expect(localStorage.getItem("healthysleep-chat-history")).toBeNull();
    expect(sessionStorage.length).toBe(0);

    fireEvent.click(screen.getByRole("button", { name: /Chat baru/i }));
    expect(
      screen.queryByText("Insomnia adalah kesulitan mulai atau mempertahankan tidur."),
    ).not.toBeInTheDocument();
  });

  it("ignores late response if Chat baru is clicked while request is in flight", async () => {
    let resolvePending!: (value: Response) => void;
    const pendingPromise = new Promise<Response>((resolve) => {
      resolvePending = resolve;
    });

    vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(pendingPromise));

    const { router, queryClient } = createUiTestRouter("/chat");
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    );

    const input = await screen.findByLabelText("Pertanyaan kesehatan tidur");
    fireEvent.change(input, { target: { value: "Apa itu REM?" } });
    fireEvent.submit(input.closest("form")!);

    expect(await screen.findByText("Apa itu REM?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Chat baru/i }));

    resolvePending(
      new Response(
        JSON.stringify({
          requestId: "req-late",
          mode: "mock",
          outcome: "answered",
          blocks: [{ text: "Jawaban terlambat", sourceIds: ["nih-healthy-sleep-2011:p010:c01"] }],
          sources: [
            {
              id: "nih-healthy-sleep-2011:p010:c01",
              title: "Your Guide to Healthy Sleep",
              pdfPage: 10,
              printedPage: 4,
              section: "REM",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    await waitFor(() => {
      expect(screen.queryByText("Jawaban terlambat")).not.toBeInTheDocument();
    });
  });
});
