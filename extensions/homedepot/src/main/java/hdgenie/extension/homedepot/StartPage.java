package hdgenie.extension.homedepot;

import android.util.Base64;
import android.util.Log;
import android.webkit.WebView;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Replaces the app's home page with a blank page that has a search box and the startup animation.
 *
 * The home page is a web page in one of the app's web views. When it starts loading, the load is
 * stopped and a page of our own is shown instead, so nothing of the real home page is fetched.
 * The animation is the file assets/hdgenie/startup.mp4, added to the app by the patch.
 */
@SuppressWarnings("unused")
public final class StartPage {
    private static final String TAG = "HDGenie";
    private static final String ASSET = "hdgenie/startup.mp4";

    /** The address of the page we show. It is the home path, with a fragment that marks it as ours. */
    private static final String OWN_URL = "https://www.homedepot.com/#hdgenie";

    private static final String PAGE = "<!DOCTYPE html><html><head><meta charset=\"utf-8\">"
            + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">"
            + "<style>"
            + "html,body{margin:0;height:100%;background:#000;overflow:hidden}"
            + "video{position:fixed;left:0;top:0;width:100%;height:100%;object-fit:cover;background:#000}"
            + "form{position:fixed;left:12px;right:12px;top:12px;display:flex;gap:8px;z-index:2}"
            + "input{flex:1;min-width:0;box-sizing:border-box;height:46px;padding:0 16px;border:0;border-radius:23px;"
            + "font:17px sans-serif;background:rgba(255,255,255,.94);color:#222;outline:none}"
            + "button{flex:0 0 auto;height:46px;padding:0 18px;border:0;border-radius:23px;font:700 16px sans-serif;"
            + "background:#f96302;color:#fff}"
            + "</style></head><body>"
            + "<video id=\"v\" playsinline preload=\"auto\" src=\"data:video/mp4;base64,@VIDEO@\"></video>"
            + "<form id=\"f\" action=\"#\"><input id=\"q\" type=\"search\" placeholder=\"Search\" enterkeyhint=\"search\" "
            + "autocomplete=\"off\" autocapitalize=\"none\"><button type=\"submit\">Search</button></form>"
            + "<script>"
            + "var v=document.getElementById('v');"
            + "v.play().catch(function(){v.muted=true;v.play().catch(function(){});});"
            + "document.getElementById('f').addEventListener('submit',function(e){e.preventDefault();"
            + "var q=document.getElementById('q').value.trim();"
            + "if(q)location.href='https://www.homedepot.com/s/'+encodeURIComponent(q);});"
            + "</script></body></html>";

    private static String page;

    private StartPage() {
    }

    /**
     * Injection point: start of onPageStarted of the app's web view clients.
     *
     * @param view the web view that starts a page
     * @param url  the address it loads
     */
    public static void pageStarted(WebView view, String url) {
        try {
            if (view == null || url == null || url.contains("#hdgenie") || !isHome(url)) return;
            final String html = page(view);
            if (html == null) return;
            // Loaded after the current callback, so the app's web view is not changed inside it.
            view.post(new Runnable() {
                @Override
                public void run() {
                    try {
                        view.stopLoading();
                        view.loadDataWithBaseURL(OWN_URL, html, "text/html", "utf-8", OWN_URL);
                    } catch (Throwable t) {
                        Log.w(TAG, "Could not show the start page", t);
                    }
                }
            });
        } catch (Throwable t) {
            Log.w(TAG, "Start page failed", t);
        }
    }

    /** The home page of the site: its path is "/" and nothing else. */
    private static boolean isHome(String url) {
        if (!url.startsWith("http") || !url.contains("homedepot.")) return false;
        int start = url.indexOf("://");
        if (start < 0) return false;
        String rest = url.substring(start + 3);
        int slash = rest.indexOf('/');
        if (slash < 0) return true;
        String path = rest.substring(slash);
        int end = 0;
        while (end < path.length() && path.charAt(end) != '?' && path.charAt(end) != '#') end++;
        return path.substring(0, end).equals("/");
    }

    private static synchronized String page(WebView view) {
        if (page != null) return page;
        try (InputStream in = view.getContext().getAssets().open(ASSET)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[16384];
            int read;
            while ((read = in.read(buffer)) > 0) out.write(buffer, 0, read);
            String video = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            page = PAGE.replace("@VIDEO@", video);
        } catch (Throwable t) {
            Log.w(TAG, "The startup animation is missing", t);
        }
        return page;
    }
}
