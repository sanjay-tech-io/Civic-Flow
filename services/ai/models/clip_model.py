import torch
from PIL import Image
class ClipModel:
    def __init__(self):
        from transformers import CLIPProcessor, CLIPModel
        self.device = 'cuda' if torch.cuda.is_available() else 'cpu'
        self.model = CLIPModel.from_pretrained('openai/clip-vit-base-patch32').to(self.device)
        self.processor = CLIPProcessor.from_pretrained('openai/clip-vit-base-patch32')
    def similarity(self, image: Image.Image, text: str) -> float:
        inputs = self.processor(text=[text], images=image, return_tensors='pt', padding=True).to(self.device)
        with torch.no_grad(): out = self.model(**inputs)
        img = out.image_embeds / out.image_embeds.norm(dim=-1, keepdim=True)
        txt = out.text_embeds / out.text_embeds.norm(dim=-1, keepdim=True)
        return float((img @ txt.T).item())
    def image_similarity(self, a: Image.Image, b: Image.Image) -> float:
        inputs = self.processor(images=[a,b], return_tensors='pt', padding=True).to(self.device)
        with torch.no_grad(): emb = self.model.get_image_features(**inputs)
        emb = emb / emb.norm(dim=-1, keepdim=True)
        return float((emb[0] @ emb[1]).item())
