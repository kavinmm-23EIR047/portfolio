import React from "react";
import OlaibooksShowcase from "../components/OlaibooksShowcase";
import Portfolio from "../components/Portfolio";
import Reviews from "../components/Reviews";
import Seo from "../components/Seo";

const ProductsPage = () => {
  return (
    <div className="bg-[#F8FAFC] min-h-screen">
      <Seo path="/products" />
      <OlaibooksShowcase headingAs="h1" />
      <div className="bg-[#0057FF]">
        <Portfolio headingAs="h2" />
      </div>
      <div className="bg-[#F1F5F9]">
        <Reviews />
      </div>
    </div>
  );
};

export default ProductsPage;
