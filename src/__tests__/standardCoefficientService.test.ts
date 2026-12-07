import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { standardCoefficientService } from "@/services/standardCoefficientService";

describe("standardCoefficientService (QLSX Version 16 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const stdId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

  it("calls /standard-coefficients endpoints via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValue({ data: [] } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: stdId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: stdId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 204 } as never);

    await standardCoefficientService.listAll();
    await standardCoefficientService.getById(stdId);
    await standardCoefficientService.create({
      item_code: " SP001 ",
      coefficient: 1.25,
    });
    await standardCoefficientService.update(stdId, {
      item_code: "SP001",
      coefficient: 1.375,
    });
    await standardCoefficientService.update(stdId, { coefficient: 2.5 });
    await standardCoefficientService.remove(stdId);

    expect(getSpy).toHaveBeenNthCalledWith(1, "/standard-coefficients", {
      params: {},
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      `/standard-coefficients/${stdId}`,
    );
    expect(postSpy).toHaveBeenCalledWith("/standard-coefficients", {
      item_code: "SP001",
      coefficient: 1.25,
    });
    expect(putSpy).toHaveBeenNthCalledWith(
      1,
      `/standard-coefficients/${stdId}`,
      {
        item_code: "SP001",
        coefficient: 1.375,
      },
    );
    expect(putSpy).toHaveBeenNthCalledWith(
      2,
      `/standard-coefficients/${stdId}`,
      {
        coefficient: 2.5,
      },
    );
    expect(deleteSpy).toHaveBeenCalledWith(`/standard-coefficients/${stdId}`);
  });
});
