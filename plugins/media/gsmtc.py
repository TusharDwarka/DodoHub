import asyncio
import datetime as dt

from winsdk.windows.media.control import (
    GlobalSystemMediaTransportControlsSessionManager as MediaManager,
    GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
)
from winsdk.windows.storage.streams import Buffer, InputStreamOptions

from dashhub.windows.input import hotkey


def _plays(session):
    return session.get_playback_info().playback_status == Status.PLAYING


class Backend:
    def __init__(self):
        self.manager = None

    def reset(self):
        self.manager = None

    async def _session(self, prefer):
        if self.manager is None:
            self.manager = await MediaManager.request_async()
        prefer = (prefer or "").lower()
        sessions = list(self.manager.get_sessions())
        chosen = [s for s in sessions if prefer and prefer in s.source_app_user_model_id.lower()]
        current = self.manager.get_current_session()
        if chosen or (current and _plays(current)):
            return chosen[0] if chosen else current
        # Windows keeps a paused player as the current one while a browser tab plays.
        return next((s for s in sessions if _plays(s)), current)

    async def read(self, prefer):
        s = await self._session(prefer)
        if s is None:
            return None
        p = await s.try_get_media_properties_async()
        t = s.get_timeline_properties()
        info = s.get_playback_info()
        playing, can = info.playback_status == Status.PLAYING, info.controls
        pos = t.position.total_seconds()
        if playing:
            pos += (dt.datetime.now(dt.timezone.utc) - t.last_updated_time).total_seconds()
        return {"title": p.title, "artist": p.artist, "playing": playing, "pos": pos, "dur": t.end_time.total_seconds(),
                "app": s.source_app_user_model_id.lower(),
                # A lone YouTube video has no previous one: that button then goes back to its start.
                "can": {"next": can.is_next_enabled, "prev": can.is_previous_enabled or can.is_playback_position_enabled,
                        "seek": can.is_playback_position_enabled}}

    async def art(self, prefer):
        s = await self._session(prefer)
        p = s and await s.try_get_media_properties_async()
        if not p or p.thumbnail is None:
            return None
        stream = await p.thumbnail.open_read_async()
        buf = Buffer(stream.size)
        await stream.read_async(buf, buf.capacity, InputStreamOptions.READ_AHEAD)
        return bytes(memoryview(buf)), "image/png"

    async def toggle(self, prefer):
        s = await self._session(prefer)
        if s and not await s.try_toggle_play_pause_async():
            await asyncio.to_thread(hotkey, "mediaplay")

    async def next(self, prefer):
        s = await self._session(prefer)
        if s and not await s.try_skip_next_async():
            await asyncio.to_thread(hotkey, "medianext")  # some players only listen to the key

    async def prev(self, prefer):
        s = await self._session(prefer)
        if not s:
            return
        can = s.get_playback_info().controls
        if not can.is_previous_enabled and can.is_playback_position_enabled:
            await s.try_change_playback_position_async(0)
        elif not await s.try_skip_previous_async():
            await asyncio.to_thread(hotkey, "mediaprev")

    async def seek(self, prefer, pos):
        s = await self._session(prefer)
        if s:
            await s.try_change_playback_position_async(int(max(float(pos), 0) * 10_000_000))
