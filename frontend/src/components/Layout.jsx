import { Outlet } from "react-router-dom";
import NavBar from "./NavBar/NavBar";

// `bare` pages draw their own full-width background; `compactNav` keeps only the logo and auth action.
function Layout({ bare = false, hideNav = false, compactNav = false }) {
  return (
    <>
      {!hideNav && <NavBar compact={compactNav} />}
      <main className={bare ? undefined : "page"}>
        <Outlet />
      </main>
    </>
  );
}

export default Layout;
