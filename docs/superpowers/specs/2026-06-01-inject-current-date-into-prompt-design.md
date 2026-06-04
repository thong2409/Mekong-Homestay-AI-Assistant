# Inject Current Date into System Prompt

**Date:** 2026-06-01
**Status:** Approved

## Problem
LLM doesn't know the current date, so it can't resolve relative dates like "hôm nay" (today), "ngày mai" (tomorrow). It either invents dates or asks unnecessary clarification questions.

## Solution
Inject current date/time (Vietnam timezone UTC+7) into the system prompt before each LLM call.

## Files Changed

### `backend/prompts/mainAgent.js`
- Convert from exporting a constant string → export a function `buildMainAgentSystemPrompt()`
- Append date line: `Hôm nay là Thứ ..., ngày DD/MM/YYYY. Giờ hiện tại: HH:MM (UTC+7, Việt Nam).`

### `backend/routes/chat.js`
- Replace `MAIN_AGENT_SYSTEM_PROMPT` with `buildMainAgentSystemPrompt()`

## Why This Approach
- No extra tool roundtrip
- LLM always has date context
- Minimal code change (2 files, ~10 lines)
