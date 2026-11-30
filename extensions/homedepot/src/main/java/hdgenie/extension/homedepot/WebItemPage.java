package hdgenie.extension.homedepot;

import android.util.Log;
import android.webkit.WebView;

/**
 * Shows the item numbers (Store SKU #, Internet #, Model #, UPC) at the top of the item page
 * when the app shows that page as a web page, which it does unless The Home Depot has switched
 * the native item page on for the account.
 *
 * The web page prints those numbers in one line far down the page. A script reads that line and
 * writes a copy of it above the first thing on the page. The page's own elements are not moved
 * or changed, because the page redraws them itself; the copy is kept up to date when the page
 * changes, such as after choosing another size or colour, and removed when the page has no such
 * line. The line is found by its labels, not by the page's class names.
 */
@SuppressWarnings("unused")
public final class WebItemPage {
    private static final String TAG = "HDGenie";

    /** The page may still be the previous one when a load starts, so the script is retried. */
    private static final long[] RETRY_MS = {400, 1200, 2500};

    private static final String SCRIPT = "(function(){"
            + "if(window.__hdgenieSku)return;window.__hdgenieSku=1;"
            + "var ID='hdgenie-sku',LABELS=/(Store SO SKU #|Store SKU #|Internet #|Model #|UPC Code #)/,timer=0;"
            // The smallest element that holds the whole line of item numbers.
            + "function findLine(){"
            + "var it=document.evaluate(\"//body//text()[contains(.,'Internet #')]\",document,null,7,null);"
            + "for(var i=0;i<it.snapshotLength;i++){"
            + "var e=it.snapshotItem(i).parentElement;"
            + "if(!e||e.closest('#'+ID+',script,style,noscript'))continue;"
            + "for(var up=0;e&&up<6;up++,e=e.parentElement){"
            + "var t=e.textContent||'';"
            + "if(t.length>400)break;"
            + "if(/Store SKU #|Model #/.test(t))return e;"
            + "}}return null;}"
            // The line as label and value pairs, with the store SKU first.
            + "function read(line){"
            + "var parts=(line.textContent||'').split(LABELS),out=[];"
            + "for(var i=1;i+1<parts.length;i+=2){"
            + "var v=parts[i+1].replace(/\\s+/g,' ').trim();"
            + "if(v)out.push([parts[i],v]);}"
            + "out.sort(function(a,b){return (/SKU/.test(b[0])?1:0)-(/SKU/.test(a[0])?1:0);});"
            + "return out;}"
            // A place above the first thing on the page: the breadcrumb, or else the title.
            + "function findSpot(){"
            + "var h=document.querySelector('h1');if(!h)return null;"
            + "var c=document.querySelector(\"nav[aria-label*='readcrumb'],[class*='breadcrumb'],[class*='Breadcrumb'],[data-component*='readcrumb']\");"
            + "var s=(c&&(c.compareDocumentPosition(h)&4)&&!c.contains(h))?c:h;"
            // Step out of rows, so the copy gets a line of its own.
            + "for(var up=0;up<6&&s.parentElement&&s.parentElement!==document.body;up++){"
            + "var cs=getComputedStyle(s.parentElement),d=cs.display;"
            + "var row=(d.indexOf('flex')>=0&&cs.flexDirection.indexOf('row')===0)||d.indexOf('grid')>=0||d.indexOf('inline')===0;"
            + "if(!row)break;s=s.parentElement;}"
            + "return s;}"
            + "function sync(){"
            + "timer=0;"
            + "var box=document.getElementById(ID),line=findLine();"
            + "if(!line){if(box)box.remove();return;}"
            + "var items=read(line);"
            + "if(!items.length){if(box)box.remove();return;}"
            + "var key=JSON.stringify(items);"
            + "if(!box||!box.isConnected){"
            + "var spot=findSpot();if(!spot||!spot.parentElement)return;"
            + "box=document.createElement('div');box.id=ID;"
            + "box.style.cssText='display:block;width:100%;box-sizing:border-box;padding:8px 16px;margin:0;"
            + "font-size:14px;line-height:1.5;color:inherit;user-select:text;-webkit-user-select:text;';"
            + "spot.parentElement.insertBefore(box,spot);}"
            + "if(box.getAttribute('data-key')===key)return;"
            + "box.setAttribute('data-key',key);"
            + "while(box.firstChild)box.removeChild(box.firstChild);"
            + "items.forEach(function(p,i){"
            + "var s=document.createElement('span');"
            + "s.style.cssText='display:inline-block;margin-right:14px;white-space:nowrap;';"
            + "var b=document.createElement(i===0?'b':'span');b.textContent=p[0]+' '+p[1];"
            + "s.appendChild(b);box.appendChild(s);});}"
            + "function later(){if(!timer)timer=setTimeout(sync,150);}"
            + "new MutationObserver(later).observe(document.documentElement,{childList:true,subtree:true,characterData:true});"
            + "later();"
            + "})();";

    private static boolean logged;

    private WebItemPage() {
    }

    /** Injection point: start of onPageFinished of the app's two WebViewClients. */
    public static void pageFinished(WebView view) {
        run(view);
    }

    /** Injection point: start of onPageStarted of the app's two WebViewClients. */
    public static void pageStarted(WebView view) {
        try {
            if (view == null) return;
            for (long delay : RETRY_MS) {
                view.postDelayed(() -> run(view), delay);
            }
        } catch (Throwable t) {
            log(t);
        }
    }

    private static void run(WebView view) {
        try {
            if (view != null) view.evaluateJavascript(SCRIPT, null);
        } catch (Throwable t) {
            log(t);
        }
    }

    private static void log(Throwable t) {
        if (!logged) {
            logged = true;
            Log.w(TAG, "Item numbers not added to the web item page", t);
        }
    }
}
