import { sendWhatsAppTemplate } from "./whatsapp";

describe("sendWhatsAppTemplate", () => {
  const originalFetch = global.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.WHATSAPP_TOKEN = "test-token";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "test-phone-id";
  });

  afterEach(() => {
    global.fetch = originalFetch;
    process.env = { ...originalEnv };
  });

  it("returns ok:false without calling fetch when credentials are missing", async () => {
    delete process.env.WHATSAPP_TOKEN;
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await sendWhatsAppTemplate("+15551234567", "some_template", "en", ["a", "b"]);

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/not configured/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends the template name, language, and body parameters in the expected shape", async () => {
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: "wamid.abc123" }] }),
    });
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await sendWhatsAppTemplate("+15551234567", "student_registration_confirmation", "en", [
      "Parent Name",
      "Student Name",
      "3",
      "8500.00",
    ]);

    expect(result.ok).toBe(true);
    expect(result.messageId).toBe("wamid.abc123");

    const [, requestInit] = fetchSpy.mock.calls[0];
    const body = JSON.parse(requestInit.body as string);

    expect(body.to).toBe("+15551234567");
    expect(body.template.name).toBe("student_registration_confirmation");
    expect(body.template.language.code).toBe("en");
    expect(body.template.components[0].parameters).toEqual([
      { type: "text", text: "Parent Name" },
      { type: "text", text: "Student Name" },
      { type: "text", text: "3" },
      { type: "text", text: "8500.00" },
    ]);
  });

  it("surfaces the API's error message when the request fails", async () => {
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: false,
      json: async () => ({ error: { message: "Template not approved" } }),
    });
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await sendWhatsAppTemplate("+15551234567", "unapproved_template", "en", []);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("Template not approved");
  });

  it("returns ok:false rather than throwing when fetch itself rejects (network failure)", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("network down")) as unknown as typeof fetch;

    const result = await sendWhatsAppTemplate("+15551234567", "some_template", "en", []);

    expect(result.ok).toBe(false);
    expect(result.error).toBe("network down");
  });
});
