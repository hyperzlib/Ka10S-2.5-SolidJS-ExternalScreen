import { createSignal, For, onCleanup, onMount } from "solid-js";

export default function Clock(props) {
  const [ampm, setAmpm] = createSignal("am");
  const [time, setTime] = createSignal(["1", "0", "0", "0"]);

  let dateText = "";
  let timer = null;

  const refresh = () => {
    if (!navigator.mozL10n || !navigator.mozL10n.ready) {
      return;
    }

    navigator.mozL10n.ready(() => {
      const now = new Date();
      const dtf = new navigator.mozL10n.DateTimeFormat();
      const is12h = window.navigator.mozHour12;

      const nextAmpm = is12h ? dtf.localeFormat(now, "%p") : "";
      const timeFormat = is12h ? "%I%M" : "%H%M";
      const timeStr = ("0" + dtf.localeFormat(now, timeFormat)).slice(-4);
      const timeDigits = timeStr.split("");

      const isZh = navigator.language.startsWith("zh");
      const dateFormat = isZh ? "%-m月%e日 %a" : "%a, %b %e";
      const nextDateText = dtf.localeFormat(now, dateFormat);

      setAmpm(nextAmpm);
      setTime(timeDigits);

      if (nextDateText !== dateText) {
        dateText = nextDateText;
        if (props.onDateUpdate) {
          props.onDateUpdate(nextDateText);
        }
      }
    });
  };

  const start = () => {
    refresh();
    const now = new Date();
    const untilNextMinute = 1000 * (60 - now.getSeconds());
    timer = setTimeout(() => {
      timer = setInterval(refresh, 60000);
    }, untilNextMinute);
  };

  const stop = () => {
    if (timer) {
      clearInterval(timer);
      clearTimeout(timer);
      timer = null;
    }
  };

  const handleEvent = (evt) => {
    if (
      evt.type === "screenchange" ||
      evt.type === "moztimechange" ||
      evt.type === "timeformatchange"
    ) {
      refresh();
    }
  };

  onMount(() => {
    start();
    window.addEventListener("screenchange", handleEvent);
    window.addEventListener("moztimechange", handleEvent);
    window.addEventListener("timeformatchange", handleEvent);
  });

  onCleanup(() => {
    stop();
    window.removeEventListener("screenchange", handleEvent);
    window.removeEventListener("moztimechange", handleEvent);
    window.removeEventListener("timeformatchange", handleEvent);
  });

  return (
    <div id="default-screen-time-container">
      <div id="default-screen-ampm" class="screen-text">
        {ampm()}
      </div>
      <div id="default-screen-time" class="clock-dir">
        <For each={time()}>
          {(value, i) => (
            <Show
              when={i() !== 2}
              fallback={<div class="clock-colon left2right" />}
            >
              <div
                class={"clock-icon-box bold box" + i()}
                data-icon={"numeric_" + value + "_bold"}
              />
            </Show>
          )}
        </For>
      </div>
    </div>
  );
}
