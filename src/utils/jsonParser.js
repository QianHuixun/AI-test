export function parseJsonWithRepair(content) {
  try {
    return JSON.parse(content)
  } catch (strictError) {
    const repaired = repairLooseStringQuotes(content)
    try {
      return JSON.parse(repaired)
    } catch {
      throw strictError
    }
  }
}

export function repairLooseStringQuotes(content) {
  let output = ""
  let inString = false
  let escaped = false

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index]

    if (!inString) {
      output += char
      if (char === '"') {
        inString = true
        escaped = false
      }
      continue
    }

    if (escaped) {
      output += char
      escaped = false
      continue
    }

    if (char === "\\") {
      output += char
      escaped = true
      continue
    }

    if (char === '"') {
      if (isLikelyClosingQuote(content, index)) {
        output += char
        inString = false
      } else {
        output += '\\"'
      }
      continue
    }

    output += char
  }

  return output
}

function isLikelyClosingQuote(content, quoteIndex) {
  const next = nextNonWhitespaceChar(content, quoteIndex + 1)
  return next === ":" || next === "," || next === "}" || next === "]" || next === ""
}

function nextNonWhitespaceChar(content, startIndex) {
  for (let index = startIndex; index < content.length; index += 1) {
    const char = content[index]
    if (!/\s/.test(char)) return char
  }
  return ""
}
