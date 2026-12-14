import { Routes, Route } from "react-router-dom";
import { Nav } from "./components/rift/Nav";
import { ScrollToTop } from "./components/motion/ScrollToTop";
import { Home } from "./pages/Home";
import { Businesses } from "./pages/Businesses";
import { Partners } from "./pages/Partners";
import { PartnerDashboard } from "./pages/PartnerDashboard";
import { Blog } from "./pages/Blog";
import { BlogPost } from "./pages/BlogPost";
import { Terms } from "./pages/Terms";
import { Privacy } from "./pages/Privacy";
import { DeleteAccount } from "./pages/DeleteAccount";

function App() {
  // light theme, matching the institutional home rebuild
  return (
    <div className="theme-light">
      <ScrollToTop />
      <Nav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/businesses" element={<Businesses />} />
        <Route path="/partners" element={<Partners />} />
        <Route path="/partners/dashboard" element={<PartnerDashboard />} />
        <Route path="/blog" element={<Blog />} />
        <Route path="/blog/:slug" element={<BlogPost />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </div>
  );
}

export default App;
