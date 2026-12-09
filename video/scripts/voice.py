"""Voiceover for the demo with Microsoft Edge neural TTS (edge-tts): each scene's line in scenes.json
becomes public/vo/<scene>.wav, its word timings public/vo/<scene>.words.json (for karaoke captions),
and its length goes back into scenes.json as voSeconds.

    .venv/bin/python scripts/voice.py [scenes.json]   (replay-scenes.json for the replay clip)
"""
import asyncio, json, os, subprocess, sys

import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+6%"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


async def speak(scene):
    mp3 = os.path.join(ROOT, "public", "vo", scene["id"] + ".mp3")
    wav = os.path.join(ROOT, "public", "vo", scene["id"] + ".wav")
    words = []
    communicate = edge_tts.Communicate(scene["say"], VOICE, rate=RATE, boundary="WordBoundary")
    with open(mp3, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({"text": chunk["text"], "start": chunk["offset"] / 1e7, "end": (chunk["offset"] + chunk["duration"]) / 1e7})
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", mp3, "-af", "loudnorm=I=-15:TP=-1.5", "-ar", "48000", "-ac", "2", wav], check=True)
    os.remove(mp3)
    json.dump(words, open(os.path.join(ROOT, "public", "vo", scene["id"] + ".words.json"), "w"))
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", wav], capture_output=True, text=True).stdout
    scene["voSeconds"] = round(float(out), 2)


async def main():
    path = os.path.join(ROOT, sys.argv[1] if len(sys.argv) > 1 else "scenes.json")
    scenes = json.load(open(path))
    os.makedirs(os.path.join(ROOT, "public", "vo"), exist_ok=True)
    for s in scenes:
        for attempt in range(6):  # the service drops a connection now and then
            try:
                await speak(s)
                break
            except edge_tts.exceptions.EdgeTTSException as e:
                if attempt == 5:
                    raise
                print(f"{s['id']}: {type(e).__name__}, retrying")
                await asyncio.sleep(3 + attempt * 3)
    json.dump(scenes, open(path, "w"), indent=1)
    print(" ".join(f"{s['id']}={s['voSeconds']}s" for s in scenes), "total", round(sum(s["voSeconds"] for s in scenes), 1))

asyncio.run(main())
