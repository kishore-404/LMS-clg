interface CardProps {
  title: string;
  onClick: () => void;
}

const Card: React.FC<CardProps> = ({ title, onClick }) => {
  return (
    <div
      onClick={onClick}
      className="cursor-pointer p-6 rounded-xl shadow hover:shadow-lg bg-white text-center"
    >
      <h2 className="text-xl font-semibold">{title}</h2>
    </div>
  );
};

export default Card;
