"""One submitted document: its progress, its result, and how it ended.

Reading a PDF takes seconds when the OCR is cached and considerably longer when
it is not, so an HTTP request cannot wait for it. Each submission becomes a Job
that runs on its own thread and records every step as it happens; the front end
polls the job and renders that record.

Nothing here knows what a pipeline stage is — see runner.py for that. This file
only counts steps and holds the answer.

The store is in memory, which is all a demo needs: jobs live as long as the
process does and are gone when it restarts.
"""
import time
import uuid
import logging
import threading

log = logging.getLogger(__name__)

# job.status
QUEUED, RUNNING, DONE, ERROR = "queued", "running", "done", "error"

# event.state — a step is running, finished, or was not needed
STEP_RUNNING, STEP_OK, STEP_SKIPPED, STEP_ERROR = "running", "ok", "skipped", "error"


class JobError(Exception):
    """A failure the user can act on — a missing file, an unknown country.

    Its message is shown as it is written. Anything else that escapes the runner
    is a bug, and is reported with its exception type so it can be found.
    """


class Job:
    """A run in progress, safe to read from the request thread while it works."""

    def __init__(self, job_id):
        self.id = job_id
        self.status = QUEUED
        self.created_at = time.time()
        self.started_at = None
        self.finished_at = None
        self.error = None
        self.results = None       # what GET /jobs/<id>/results returns
        self.report_path = None   # the .xlsx, once it is written
        self.workdir = None       # where this job's uploads were saved
        self._events = []
        self._lock = threading.Lock()

    # ── progress, as the runner makes it ──────────────────────────────────────
    def step(self, text):
        """Announce a step and return a done() that closes it.

        The same shape as `cli/demo.step`, so the web log reads like the terminal
        one: a numbered line, then how it went and how long it took.
        """
        started = time.time()
        with self._lock:
            event = {"step": len(self._events) + 1, "text": text,
                     "state": STEP_RUNNING, "detail": "", "notes": [],
                     "seconds": None}
            self._events.append(event)

        def done(detail="", state=STEP_OK):
            with self._lock:
                event["detail"] = detail
                event["state"] = state
                event["seconds"] = round(time.time() - started, 1)
        return done

    def note(self, text):
        """A line of detail under the step in progress — demo.py prints these dim."""
        with self._lock:
            if self._events:
                self._events[-1]["notes"].append(text)

    # ── what the routes read ──────────────────────────────────────────────────
    def snapshot(self):
        """The job as GET /api/jobs/<id> returns it — a copy, safe to serialise."""
        with self._lock:
            since = self.started_at or self.created_at
            return {
                "job_id": self.id,
                "status": self.status,
                "events": [dict(e, notes=list(e["notes"])) for e in self._events],
                "elapsed": round((self.finished_at or time.time()) - since, 1),
                "error": self.error,
                "has_results": self.results is not None,
                "has_report": self.report_path is not None,
            }

    # ── the thread's own bookkeeping ──────────────────────────────────────────
    def _begin(self):
        with self._lock:
            self.status = RUNNING
            self.started_at = time.time()

    def _succeed(self):
        with self._lock:
            self.status = DONE
            self.finished_at = time.time()

    def _fail(self, exc):
        message = str(exc) if isinstance(exc, JobError) else f"{type(exc).__name__}: {exc}"
        with self._lock:
            self.status = ERROR
            self.finished_at = time.time()
            self.error = message
            for event in reversed(self._events):
                if event["state"] == STEP_RUNNING:
                    event["state"] = STEP_ERROR
                    event["detail"] = message
                    break


class JobStore:
    """Every job this process has run, by id."""

    def __init__(self):
        self._jobs = {}
        self._lock = threading.Lock()

    def create(self):
        job = Job(uuid.uuid4().hex[:12])
        with self._lock:
            self._jobs[job.id] = job
        return job

    def get(self, job_id):
        with self._lock:
            return self._jobs.get(job_id)

    def start(self, job, work):
        """Run work(job) on its own thread. The job records how it went."""
        def _run():
            job._begin()
            try:
                work(job)
            except Exception as exc:               # noqa: BLE001 — the job reports it
                if not isinstance(exc, JobError):
                    log.exception("job %s failed", job.id)
                job._fail(exc)
            else:
                job._succeed()

        threading.Thread(target=_run, name=f"job-{job.id}", daemon=True).start()


JOBS = JobStore()
