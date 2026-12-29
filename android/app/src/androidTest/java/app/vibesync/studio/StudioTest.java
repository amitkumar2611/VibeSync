package app.vibesync.studio;

import static org.junit.Assert.*;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class StudioTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String js) throws Exception {
        ArrayBlockingQueue<String> reply = new ArrayBlockingQueue<>(1);
        scenario.onActivity(a -> a.getBridge().getWebView().evaluateJavascript(js, reply::offer));
        return reply.poll(12, TimeUnit.SECONDS);
    }

    private void waitUntil(ActivityScenario<MainActivity> scenario, String condition) throws Exception {
        for (int i = 0; i < 120; i++) {
            if ("true".equals(evaluate(scenario, "!!(" + condition + ")"))) return;
            Thread.sleep(500);
        }
        fail("Timed out: " + condition);
    }

    @Test public void opensOfflineAndExposesNativeExport() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            waitUntil(scenario, "document.querySelector('.example')");
            assertEquals("true", evaluate(scenario,
                "['App','StudioExport','Share'].every(key=>!!window.Capacitor.Plugins[key])"));
            evaluate(scenario, "document.querySelectorAll('.example')[1].click()");
            waitUntil(scenario, "document.querySelector('#bedChoice')");
            assertEquals("\"Travel\"", evaluate(scenario, "current.mood"));
            assertEquals("\"Outdoor adventure\"", evaluate(scenario, "current.scene"));
            evaluate(scenario,
                "window.Capacitor.Plugins.StudioExport.begin({size:0,mp4:true}).catch(()=>window.invalidRejected=true)");
            waitUntil(scenario, "window.invalidRejected");
        }
    }
}
