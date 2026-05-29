export function normalizePayload(raw) {
  if (isExportedAnnotationPayload(raw)) {
    return raw.items.map(normalizeExportedItem).filter(Boolean)
  }

  const conversations = pickConversationList(raw)
  const normalized = []

  conversations.forEach((conversation, conversationIndex) => {
    const conversationId = String(
      pickFirst(conversation, ["conversationId", "conversation_id", "sessionId", "session_id", "id"]) ||
        `conv_${conversationIndex + 1}`
    )
    const messages = normalizeMessages(conversation)

    if (messages.length) {
      messages.forEach((message, messageIndex) => {
        if (!isAssistantRole(message.role)) return

        const userQuestion = findLatestUserMessage(messages, messageIndex)
        normalized.push(
          createAnnotationItem({
            conversation,
            conversationId,
            responseId: buildResponseId(conversationId, message.id, messageIndex),
            userQuestion,
            assistantAnswer: message.content,
            messages,
            assistantMessageIndex: messageIndex
          })
        )
      })
      return
    }

    const userQuestion =
      pickFirst(conversation, ["question", "userQuestion", "user_question", "query", "input", "userInput", "user_input"]) ||
      ""
    const assistantAnswer =
      pickFirst(conversation, [
        "answer",
        "assistantAnswer",
        "assistant_answer",
        "assistantResponse",
        "assistant_response",
        "reply",
        "response",
        "output"
      ]) || ""

    if (assistantAnswer) {
      normalized.push(
        createAnnotationItem({
          conversation,
          conversationId,
          responseId: String(pickFirst(conversation, ["responseId", "response_id", "answerId", "answer_id", "id"]) || conversationId),
          userQuestion,
          assistantAnswer,
          messages: [
            { id: `${conversationId}_user`, role: "user", content: userQuestion, time: "" },
            { id: `${conversationId}_assistant`, role: "assistant", content: assistantAnswer, time: "" }
          ],
          assistantMessageIndex: 1
        })
      )
    }
  })

  return normalized
}

export function pickConversationList(raw) {
  if (Array.isArray(raw)) return raw
  if (!raw || typeof raw !== "object") return []

  const candidateKeys = ["conversations", "data", "records", "items", "list", "cases"]
  for (const key of candidateKeys) {
    if (Array.isArray(raw[key])) return raw[key]
  }

  return [raw]
}

export function normalizeMessages(conversation) {
  const messageList = pickFirst(conversation, ["messages", "dialogues", "dialogue", "conversation", "chat", "history", "records", "turns"])
  if (!Array.isArray(messageList)) return []

  return messageList
    .flatMap((message, index) => {
      if (typeof message === "string") {
        return { id: `msg_${index + 1}`, role: index % 2 === 0 ? "user" : "assistant", content: message, time: "" }
      }

      const role = String(pickFirst(message, ["role", "sender", "speaker", "from", "type", "author"]) || "")
      if (!role) {
        const userText = String(
          pickFirst(message, ["question", "userQuestion", "user_question", "user", "customer", "query", "input", "userInput"]) || ""
        ).trim()
        const assistantText = String(
          pickFirst(message, [
            "answer",
            "assistantAnswer",
            "assistant_answer",
            "assistant",
            "bot",
            "reply",
            "response",
            "output"
          ]) || ""
        ).trim()
        return [
          userText
            ? {
                id: String(pickFirst(message, ["userMessageId", "user_message_id"]) || `msg_${index + 1}_user`),
                role: "user",
                content: userText,
                time: pickFirst(message, ["time", "timestamp", "createdAt", "created_at"]) || ""
              }
            : null,
          assistantText
            ? {
                id: String(pickFirst(message, ["assistantMessageId", "assistant_message_id"]) || `msg_${index + 1}_assistant`),
                role: "assistant",
                content: assistantText,
                time: pickFirst(message, ["time", "timestamp", "createdAt", "created_at"]) || ""
              }
            : null
        ].filter(Boolean)
      }

      const content = String(pickFirst(message, ["content", "text", "message", "utterance", "query", "answer", "reply"]) || "").trim()

      return {
        id: String(pickFirst(message, ["id", "messageId", "message_id"]) || `msg_${index + 1}`),
        role: normalizeRole(role),
        content,
        time: pickFirst(message, ["time", "timestamp", "createdAt", "created_at"]) || ""
      }
    })
    .filter((message) => message.content)
}

export function normalizeRole(role) {
  const value = String(role || "")
    .trim()
    .toLowerCase()
  if (["assistant", "bot", "ai", "agent", "service", "customer_service", "客服", "客服助手", "客服回复", "机器人"].includes(value)) {
    return "assistant"
  }
  if (["user", "customer", "human", "client", "客户", "用户", "顾客"].includes(value)) {
    return "user"
  }
  return value || "unknown"
}

export function isAssistantRole(role) {
  return normalizeRole(role) === "assistant"
}

export function createAnnotationItem({ conversation, conversationId, responseId, userQuestion, assistantAnswer, messages, assistantMessageIndex }) {
  return {
    conversationId,
    responseId,
    userQuestion,
    assistantAnswer,
    messages,
    assistantMessageIndex,
    original: conversation,
    annotation: emptyAnnotation()
  }
}

export function emptyAnnotation() {
  return {
    mainLabel: "",
    issueTags: [],
    note: "",
    updatedAt: ""
  }
}

export function pickFirst(source, keys) {
  if (!source || typeof source !== "object") return ""
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && value !== "") return value
  }
  return ""
}

function findLatestUserMessage(messages, assistantIndex) {
  for (let index = assistantIndex - 1; index >= 0; index -= 1) {
    if (normalizeRole(messages[index].role) === "user") return messages[index].content
  }
  return ""
}

function buildResponseId(conversationId, messageId, messageIndex) {
  const suffix = String(messageId || `msg_${messageIndex + 1}`)
  if (suffix === conversationId || suffix.startsWith(`${conversationId}_`)) {
    return suffix
  }
  return `${conversationId}_${suffix}`
}

function isExportedAnnotationPayload(raw) {
  return Boolean(raw && typeof raw === "object" && Array.isArray(raw.items) && raw.items.some((item) => item?.annotation))
}

function normalizeExportedItem(item) {
  if (!item || typeof item !== "object" || !item.responseId || !item.assistantAnswer) return null

  return {
    conversationId: String(item.conversationId || "conv_1"),
    responseId: String(item.responseId),
    userQuestion: String(item.userQuestion || ""),
    assistantAnswer: String(item.assistantAnswer || ""),
    messages: Array.isArray(item.messages) ? item.messages : [],
    assistantMessageIndex: Number.isInteger(item.assistantMessageIndex) ? item.assistantMessageIndex : 0,
    original: item.original || null,
    annotation: {
      ...emptyAnnotation(),
      ...item.annotation,
      issueTags: Array.isArray(item.annotation?.issueTags) ? item.annotation.issueTags : []
    }
  }
}
