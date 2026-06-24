# Session Debug Notes

This file records the current `GET /session` behavior.

## Purpose

`GET /session` returns the current in-memory study records created by successful `POST /explain` calls.

This is the first small step toward the V0.1 goal:

```text
selected text
  ->
explain result
  ->
save this learning record
  ->
read current session records
```

## Current API

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/session` | Read current study session records |

## Response Shape

```json
{
  "items": [
    {
      "id": 1,
      "page_title": "linear algebra notes",
      "page_url": "https://example.com/linear-algebra",
      "selected_text": "Matrix multiplication can be viewed as composition of linear transformations.",
      "answer": "This is an explanation...",
      "learning_path": ["first identify the objects", "then connect them to composition"],
      "pitfalls": ["do not treat multiplication as only number arithmetic"],
      "search_queries": ["linear transformation composition matrix multiplication"],
      "mode": "basic explanation",
      "followups": []
    }
  ],
  "total": 1
}
```

## Important Limitation

The current session store is in memory.

That means:

| Action | Result |
|---|---|
| Successful `POST /explain` | Adds one session item |
| `GET /session` | Returns current process records |
| Restart backend | Clears all session records |

This is intentional for now. SQLite or JSON persistence can be added after the end-to-end flow is stable.

## PowerShell Check

Empty session after backend restart:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8765/session" -Method GET
```

Expected:

```json
{
  "items": [],
  "total": 0
}
```

Create one record:

```powershell
$body = @{
  page_title = "linear algebra notes"
  page_url = "https://example.com/linear-algebra"
  selected_text = "Matrix multiplication can be viewed as composition of linear transformations."
  user_level = "college student"
  mode = "basic explanation"
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "http://127.0.0.1:8765/explain" `
  -Method POST `
  -ContentType "application/json" `
  -Body $body
```

Read session again:

```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:8765/session" -Method GET | ConvertTo-Json -Depth 5
```

Expected:

```json
{
  "items": [
    {
      "id": 1,
      "page_title": "linear algebra notes",
      "page_url": "https://example.com/linear-algebra",
      "selected_text": "Matrix multiplication can be viewed as composition of linear transformations.",
      "answer": "This is an explanation...",
      "learning_path": [
        "first identify the objects",
        "then connect them to composition"
      ],
      "pitfalls": [
        "do not treat multiplication as only number arithmetic"
      ],
      "search_queries": [
        "linear transformation composition matrix multiplication"
      ],
      "mode": "basic explanation",
      "followups": []
    }
  ],
  "total": 1
}
```
