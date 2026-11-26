// Screen stack inside the app - so the system "Back" knows whether there is somewhere to go back to.
// A "replace" navigation (router.replace: launch link -> deal, "Back" -> home) does not push a screen but replaces
// the top one: call markReplace() before such a navigation. Otherwise "Back" from a deal opened via a link would try
// to go back into a history with nothing behind it.
// markBack() - the next navigation is a return to the previous screen without router.back() (fallback "Back"
// when a foreign entry ended up in the browser history and router.back() did not change the URL).
let stack = [];
let replacing = false;
let backing = false;

export function markReplace() {
    replacing = true;
}

export function markBack() {
    backing = true;
}

function setTop(path) {
    if (stack.length) stack[stack.length - 1] = path;
    else stack.push(path);
}

export function recordPath(path) {
    if (backing) {
        backing = false;
        stack.pop();
        if (stack[stack.length - 1] !== path) setTop(path);
        return;
    }
    if (replacing) {
        replacing = false;
        setTop(path);
        return;
    }
    if (stack[stack.length - 1] === path) return;
    // Returned to the previous screen (system "Back" or a gesture) - pop the top one
    if (stack.length >= 2 && stack[stack.length - 2] === path) {
        stack.pop();
        return;
    }
    stack.push(path);
}

export function canGoBack() {
    return stack.length > 1;
}

export function previousPath() {
    return stack.length > 1 ? stack[stack.length - 2] : '/';
}
